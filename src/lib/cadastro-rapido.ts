import { temaInicialDoNicho } from "@/lib/tenant-site-themes";
import "server-only";

import {
  AccountStatus,
  SubscriptionStatus,
  UserRole,
  type Prisma,
} from "@/generated/prisma/client";
import { resolverLoteNoCadastro, marcarReservaUsada } from "@/lib/fundador-lotes";
import { VERSAO_TERMOS_ATUAL } from "@/lib/legal";
import type { NichoValue } from "@/lib/nicho";
import { CARENCIA_FUNDADOR_MS } from "@/lib/plano-fundador";
import { obterPlanoTrial } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { atribuirIndicacao, lerRefDoCookie } from "@/lib/afiliado-indicacao";
import { enfileirarPostback } from "@/lib/afiliados/postback";
import { lerOrigemDoCookie } from "@/lib/tracking/origem";
import { modulosPadrao } from "@/lib/modulos-unidade";
import { seedOperacaoBase } from "@/lib/operacao-base";

export { seedOperacaoBase };

/*
 * Cadastro rápido (diagnóstico da barbearia e home): e-mail e senha, sem
 * código de e-mail nem captcha (pedido do produto). Para não virar porta
 * aberta a robôs: honeypot (no chamador) + limite por IP em memória.
 */
const JANELA_MS = 60 * 60 * 1000;
const MAX_POR_IP = 3;
const tentativasPorIp = new Map<string, { count: number; resetAt: number }>();

export function limiteCadastroRapidoEstourado(ip: string | null): boolean {
  if (!ip) return false;
  const agora = Date.now();
  const atual = tentativasPorIp.get(ip);
  if (atual && agora < atual.resetAt) {
    if (atual.count >= MAX_POR_IP) return true;
    atual.count++;
  } else {
    tentativasPorIp.set(ip, { count: 1, resetAt: agora + JANELA_MS });
  }
  if (tentativasPorIp.size > 1000) {
    for (const [k, v] of tentativasPorIp) {
      if (agora > v.resetAt) tentativasPorIp.delete(k);
    }
  }
  return false;
}

/**
 * Barbearia nasce com o dono como profissional e sem serviço inventado: o
 * preço é do dono (boas-vindas ou cartão do painel).
 */
export async function seedBarbeariaBase(
  tx: Prisma.TransactionClient,
  accountId: string,
  unidadeId: string,
  nomeDono: string,
) {
  await seedOperacaoBase(tx, { accountId, unidadeId, nomeDono, nicho: "BARBEARIA" });
  // Hora marcada e ordem de chegada ligados desde o início (agenda + atendimentos):
  // sem a pergunta "como sua barbearia funciona".
  await tx.unidade.update({
    where: { id: unidadeId },
    data: { modoOperacao: "AGENDAMENTO", modulosAtivos: modulosPadrao("AGENDAMENTO") },
  });
}

/**
 * Dono (CLIENT_ADMIN) + assinatura do plano Trial oculto: o que faz uma conta
 * virar cliente. Usado no cadastro rápido e na conversão do contato frio.
 */
export async function criarDonoETrial(
  tx: Prisma.TransactionClient,
  params: {
    accountId: string;
    nomeDono: string;
    email: string;
    senhaHash: string;
    planoId: string;
    /** Senha temporária: troca obrigatória no primeiro login. */
    mustChangePassword?: boolean;
  },
) {
  await tx.user.create({
    data: {
      accountId: params.accountId,
      nome: params.nomeDono,
      email: params.email,
      senha: params.senhaHash,
      role: UserRole.CLIENT_ADMIN,
      mustChangePassword: params.mustChangePassword ?? false,
    },
  });
  await tx.subscription.create({
    data: {
      accountId: params.accountId,
      planId: params.planoId,
      precoPagoNoMomento: 0,
      status: SubscriptionStatus.ATIVA,
    },
  });
}

export async function emailJaTemConta(email: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true },
  });
  return Boolean(user);
}

export type ContaRapidaCriada = {
  accountId: string;
  unidadeId: string;
  slug: string;
  nomePlano: string;
  trialDias: number;
};

/**
 * Cria conta + subdomínio + unidade principal + dono + assinatura Trial, com
 * a oferta Fundador (lote da reserva ou o ativo agora) e o afiliado do cookie.
 * O que é próprio de cada entrada (serviços, profissional, dados do quiz) vem
 * em `semear`, dentro da mesma transação.
 */
export async function criarContaRapida(params: {
  nomeDono: string;
  nomeNegocio: string;
  email: string;
  senha: string;
  nicho: NichoValue;
  subSegmento?: string | null;
  slug: string;
  ip: string | null;
  trialDias: number;
  origem: string;
  reservaFundadorId?: string | null;
  unidadeExtra?: Omit<
    Prisma.UnidadeUncheckedCreateInput,
    "accountId" | "nome" | "nicho" | "subdominioId" | "principal" | "ativa"
  >;
  semear?: (
    tx: Prisma.TransactionClient,
    ids: { accountId: string; unidadeId: string },
  ) => Promise<void>;
}): Promise<ContaRapidaCriada> {
  const {
    nomeDono,
    nomeNegocio,
    nicho,
    slug,
    ip,
    trialDias,
    origem,
    reservaFundadorId,
  } = params;
  const emailNormalizado = params.email.toLowerCase();
  const plano = await obterPlanoTrial();
  const senhaHash = await bcrypt.hash(params.senha, 12);
  const trialExpiraEm = new Date();
  trialExpiraEm.setDate(trialExpiraEm.getDate() + trialDias);
  const refAfiliado = await lerRefDoCookie();
  const origemClique = await lerOrigemDoCookie();
  // A oferta vale pra quem entra enquanto há vaga; o prazo é o trial + 24h.
  const fundadorPlanoId = await resolverLoteNoCadastro(
    nicho,
    reservaFundadorId,
  ).catch(() => null);
  const elegivelFundador = fundadorPlanoId != null;
  const fundadorExpiraEm = elegivelFundador
    ? new Date(trialExpiraEm.getTime() + CARENCIA_FUNDADOR_MS)
    : null;

  const ids = await prisma.$transaction(async (tx) => {
    // INVARIANTE: `nicho` igual em Account, Subdominio e Unidade.
    const account = await tx.account.create({
      data: {
        nome: nomeNegocio,
        email: emailNormalizado,
        senha: senhaHash,
        nicho,
        accountType: "NICHO",
        status: AccountStatus.TRIAL,
        trialExpiraEm,
        aceitouTermosEm: new Date(),
        versaoTermosAceita: VERSAO_TERMOS_ATUAL,
        ipAceite: ip,
        elegivelFundador,
        fundadorExpiraEm,
        fundadorPlanoId,
        origemCadastro: origem,
        ...origemClique,
      },
    });

    const sub = await tx.subdominio.create({
      data: { accountId: account.id, slug, nicho },
    });

    const unidade = await tx.unidade.create({
      data: {
        ...params.unidadeExtra,
        accountId: account.id,
        nome: nomeNegocio,
        nicho,
        subSegmento: params.subSegmento ?? null,
        subdominioId: sub.id,
        principal: true,
        ativa: true,
      },
    });

    const temaSlug = temaInicialDoNicho(nicho);
    if (temaSlug) {
      await tx.tenantSiteConfig.create({
        data: { unidadeId: unidade.id, accountId: account.id, temaSlug },
      });
    }

    await params.semear?.(tx, { accountId: account.id, unidadeId: unidade.id });

    await criarDonoETrial(tx, {
      accountId: account.id,
      nomeDono,
      email: emailNormalizado,
      senhaHash,
      planoId: plano.id,
    });

    const indicacao = await atribuirIndicacao(tx, {
      accountId: account.id,
      emailCliente: emailNormalizado,
      ref: refAfiliado,
    });

    return { accountId: account.id, unidadeId: unidade.id, indicacao };
  });

  if (reservaFundadorId) await marcarReservaUsada(reservaFundadorId);

  const { indicacao, ...criada } = ids;
  if (indicacao) void enfileirarPostback(indicacao.afiliadoId, "cadastro", indicacao.indicacaoId);
  return { ...criada, slug, nomePlano: plano.nome, trialDias };
}
