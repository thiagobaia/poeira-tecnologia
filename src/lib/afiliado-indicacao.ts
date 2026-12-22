/**
 * Atribuição da indicação no cadastro (todos os caminhos: cadastro rápido das
 * landings e do quiz, cadastro de nicho, conta já logada).
 *
 * Ordem: cupom de afiliado válido > cookie plataforma_ref (último clique) > código
 * do formulário. Grava Account.afiliadoIndicadorId (o que gera comissão) e a
 * linha de rastro em afiliado_indicacoes (sub, UTMs, página, data do clique).
 */
import "server-only";

import { cookies } from "next/headers";

import type { Prisma } from "@/generated/prisma/client";
import { AFILIADO_REF_COOKIE, lerRefCookie, normalizarCodigo, type RefIndicacao } from "@/lib/afiliado-ref";

type Tx = Prisma.TransactionClient;

/** Indicação guardada no cookie (formato novo ou antigo). Nunca lança. */
export async function lerRefDoCookie(): Promise<RefIndicacao | null> {
  try {
    return lerRefCookie((await cookies()).get(AFILIADO_REF_COOKIE)?.value);
  } catch {
    return null;
  }
}

export type AtribuicaoFeita = {
  afiliadoId: string;
  indicacaoId: string;
  origem: "link" | "cupom" | "conta";
  cupom: string | null;
  descontoAplicado: number;
};

/**
 * Vincula a conta ao afiliado, dentro da transação do cadastro.
 * Autoindicação, afiliado bloqueado, código inválido: não faz nada.
 * Conta já vinculada: só o cupom troca o afiliado.
 */
export async function atribuirIndicacao(
  tx: Tx,
  params: {
    accountId: string;
    emailCliente: string;
    ref: RefIndicacao | null;
    /** Código vindo do formulário/URL (fallback quando não há cookie). */
    codigoInformado?: string | null;
    cupomCodigo?: string | null;
    /** Teto de desconto da plataforma (PlatformConfig.descontoMaximoCupom). */
    descontoMaximoCupom?: number;
    /** "conta": vínculo de uma conta que já existia (compra avulsa, serviço). */
    origemPadrao?: "link" | "conta";
  },
): Promise<AtribuicaoFeita | null> {
  const email = params.emailCliente.trim().toLowerCase();
  const conta = await tx.account.findUnique({
    where: { id: params.accountId },
    select: { afiliadoIndicadorId: true },
  });
  if (!conta) return null;

  // 1. Cupom de afiliado ganha do cookie.
  let afiliado: { id: string; codigoIndicacao: string } | null = null;
  let origem: AtribuicaoFeita["origem"] = params.origemPadrao ?? "link";
  let cupom: string | null = null;
  let descontoAplicado = 0;
  const cupomCodigo = params.cupomCodigo?.trim().toUpperCase();
  if (cupomCodigo) {
    const c = await tx.cupom.findFirst({
      where: { codigo: cupomCodigo, ativo: true },
      include: { afiliado: { select: { id: true, codigoIndicacao: true, email: true, status: true } } },
    });
    const valido =
      c &&
      (!c.validade || c.validade > new Date()) &&
      (!c.limiteUsos || c.totalUsos < c.limiteUsos) &&
      c.afiliado.status !== "BLOQUEADO" &&
      c.afiliado.email.toLowerCase() !== email;
    if (c && valido) {
      afiliado = { id: c.afiliado.id, codigoIndicacao: c.afiliado.codigoIndicacao };
      origem = "cupom";
      cupom = c.codigo;
      descontoAplicado = Math.min(Number(c.desconto), params.descontoMaximoCupom ?? Number(c.desconto));
      await tx.cupom.update({ where: { id: c.id }, data: { totalUsos: { increment: 1 } } });
    }
  }

  // 2. Cookie (último clique) ou código do formulário.
  if (!afiliado) {
    if (conta.afiliadoIndicadorId) return null;
    const codigo = params.ref?.codigo ?? normalizarCodigo(params.codigoInformado);
    if (!codigo) return null;
    const a = await tx.afiliado.findUnique({
      where: { codigoIndicacao: codigo },
      select: { id: true, codigoIndicacao: true, email: true, status: true },
    });
    if (!a || a.status === "BLOQUEADO" || a.email.toLowerCase() === email) return null;
    afiliado = { id: a.id, codigoIndicacao: a.codigoIndicacao };
  }

  // Sub e UTMs só valem quando o cookie é do mesmo afiliado que ficou com a indicação.
  const ref = params.ref?.codigo === afiliado.codigoIndicacao ? params.ref : null;
  const rastro = {
    afiliadoId: afiliado.id,
    origem,
    sub: ref?.sub ?? null,
    utmSource: ref?.utm_source ?? null,
    utmMedium: ref?.utm_medium ?? null,
    utmCampaign: ref?.utm_campaign ?? null,
    utmContent: ref?.utm_content ?? null,
    utmTerm: ref?.utm_term ?? null,
    paginaEntrada: ref?.pagina ?? null,
    cliqueEm: ref && Date.parse(ref.em) > 0 ? new Date(ref.em) : null,
    cupom,
  };

  const trocouAfiliado = conta.afiliadoIndicadorId !== afiliado.id;
  await tx.account.update({
    where: { id: params.accountId },
    data: {
      afiliadoIndicadorId: afiliado.id,
      ...(cupom ? { cupomUsado: cupom, descontoAplicado: descontoAplicado > 0 ? descontoAplicado : null } : {}),
    },
  });
  if (trocouAfiliado) {
    await tx.afiliado.update({ where: { id: afiliado.id }, data: { totalCadastros: { increment: 1 } } });
  }
  const linha = await tx.afiliadoIndicacao.upsert({
    where: { accountId: params.accountId },
    create: { accountId: params.accountId, ...rastro },
    update: rastro,
    select: { id: true },
  });

  return { afiliadoId: afiliado.id, indicacaoId: linha.id, origem, cupom, descontoAplicado };
}
