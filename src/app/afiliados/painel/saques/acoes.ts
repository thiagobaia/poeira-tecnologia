"use server";

import { revalidatePath } from "next/cache";

import { afiliadoDaSessao } from "@/lib/afiliados/painel";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";

type Resultado = { ok: true; mensagem: string } | { ok: false; erro: string };

const TIPOS = ["cpf", "cnpj", "email", "telefone", "aleatoria"] as const;
type TipoPix = (typeof TIPOS)[number];

function validarChave(tipo: TipoPix, bruta: string): string | null {
  const v = bruta.trim();
  const digitos = v.replace(/\D/g, "");
  switch (tipo) {
    case "cpf":
      return digitos.length === 11 ? digitos : null;
    case "cnpj":
      return digitos.length === 14 ? digitos : null;
    case "telefone":
      return digitos.length >= 10 && digitos.length <= 13 ? `+${digitos.length <= 11 ? `55${digitos}` : digitos}` : null;
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 120 ? v.toLowerCase() : null;
    case "aleatoria":
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v.toLowerCase() : null;
  }
}

export async function salvarChavePix(tipo: string, chave: string): Promise<Resultado> {
  const dados = await afiliadoDaSessao();
  if (!dados) return { ok: false, erro: "Entre de novo para salvar." };
  if (!TIPOS.includes(tipo as TipoPix)) return { ok: false, erro: "Escolha o tipo da chave." };
  const valida = validarChave(tipo as TipoPix, chave ?? "");
  if (!valida) return { ok: false, erro: "Chave Pix inválida para o tipo escolhido." };
  await prisma.afiliado.update({ where: { id: dados.afiliado.id }, data: { pixTipo: tipo, pixChave: valida } });
  revalidatePath("/afiliados/painel/saques");
  return { ok: true, mensagem: "Chave Pix salva." };
}

/** Saca todo o saldo disponível. Atômico: o saldo só zera se ainda for o mesmo lido. */
export async function solicitarSaque(): Promise<Resultado> {
  const dados = await afiliadoDaSessao();
  if (!dados) return { ok: false, erro: "Entre de novo para sacar." };
  const config = await getPlatformConfig();
  const a = await prisma.afiliado.findUnique({
    where: { id: dados.afiliado.id },
    select: { id: true, status: true, pixChave: true, pixTipo: true, totalComissaoDisponivel: true },
  });
  if (!a) return { ok: false, erro: "Cadastro de afiliado não encontrado." };
  if (a.status === "BLOQUEADO") return { ok: false, erro: "Seu cadastro está bloqueado. Fale com o suporte." };
  if (!a.pixChave || !a.pixTipo) return { ok: false, erro: "Cadastre sua chave Pix antes de sacar." };
  const disponivel = Number(a.totalComissaoDisponivel);
  if (disponivel < config.valorMinimoSaque) {
    return { ok: false, erro: `O saque mínimo é ${config.valorMinimoSaque.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.` };
  }
  const liquido = Math.max(0, disponivel - config.taxaSaque);

  try {
    await prisma.$transaction(async (tx) => {
      const r = await tx.afiliado.updateMany({
        where: { id: a.id, totalComissaoDisponivel: a.totalComissaoDisponivel },
        data: { totalComissaoDisponivel: 0 },
      });
      if (r.count === 0) throw new Error("saldo-mudou");
      await tx.saque.create({
        data: {
          afiliadoId: a.id,
          valorSolicitado: disponivel,
          taxaSaque: config.taxaSaque,
          valorLiquido: liquido,
          pixChave: a.pixChave!,
          pixTipo: a.pixTipo!,
          status: "SOLICITADO",
        },
      });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "saldo-mudou") return { ok: false, erro: "Seu saldo mudou agora. Atualize a página e tente de novo." };
    throw e;
  }
  revalidatePath("/afiliados/painel", "layout");
  return { ok: true, mensagem: "Saque pedido. O Pix cai em até 2 dias úteis." };
}
