import { prisma } from "@/lib/prisma";
import type { Nicho, Plan } from "@/generated/prisma/client";

const TRIAL_PLAN_NOME = "Trial";

/** Plano pago mais barato da vitrine (trial nunca entra). */
export async function obterPlanoMaisBarato(): Promise<Plan | null> {
  return prisma.plan.findFirst({
    where: {
      ativo: true,
      oculto: false,
      NOT: { nome: { equals: TRIAL_PLAN_NOME, mode: "insensitive" } },
    },
    orderBy: { preco: "asc" },
  });
}

/** Nome + preço do plano de entrada para copy de marketing (FAQ, etc.). */
export async function obterPlanoEntradaPublico(): Promise<{
  nome: string;
  preco: number;
  precoPromocional: number | null;
  promocaoAte: Date | null;
} | null> {
  const plano = await obterPlanoMaisBarato();
  if (!plano) return null;

  const agora = new Date();
  const promocaoAtiva =
    plano.precoPromocional != null &&
    plano.precoPromocionalInicio != null &&
    plano.precoPromocionalFim != null &&
    agora >= plano.precoPromocionalInicio &&
    agora <= plano.precoPromocionalFim;

  return {
    nome: plano.nome,
    preco: Number(plano.preco),
    precoPromocional: promocaoAtiva ? Number(plano.precoPromocional) : null,
    promocaoAte: promocaoAtiva ? plano.precoPromocionalFim : null,
  };
}

/**
 * Plano de entrada de um nicho: o mais barato entre os planos ativos e
 * visíveis daquele nicho ou genéricos (nicho nulo, valem pra todos).
 * Compara pelo preço efetivo — o promocional, se estiver dentro da validade.
 */
export async function obterPlanoEntradaNicho(nicho: Nicho): Promise<{
  nome: string;
  preco: number;
  precoPromocional: number | null;
  promocaoAte: Date | null;
} | null> {
  const planos = await prisma.plan.findMany({
    where: {
      ativo: true,
      oculto: false,
      OR: [{ nicho }, { nicho: null }],
      NOT: { nome: { equals: TRIAL_PLAN_NOME, mode: "insensitive" } },
    },
  });

  const agora = new Date();
  const candidatos = planos
    .map((p) => {
      const promocaoAtiva =
        p.precoPromocional != null &&
        p.precoPromocionalInicio != null &&
        p.precoPromocionalFim != null &&
        agora >= p.precoPromocionalInicio &&
        agora <= p.precoPromocionalFim;
      const preco = Number(p.preco);
      const precoPromocional = promocaoAtiva ? Number(p.precoPromocional) : null;
      return {
        nome: p.nome,
        preco,
        precoPromocional,
        promocaoAte: promocaoAtiva ? p.precoPromocionalFim : null,
        efetivo: precoPromocional ?? preco,
      };
    })
    .filter((p) => p.efetivo > 0)
    .sort((a, b) => a.efetivo - b.efetivo);

  const melhor = candidatos[0];
  if (!melhor) return null;
  return {
    nome: melhor.nome,
    preco: melhor.preco,
    precoPromocional: melhor.precoPromocional,
    promocaoAte: melhor.promocaoAte,
  };
}

/** Planos pagos e visíveis na vitrine — usado em copy de marketing e schema.org. */
export async function obterPlanosVitrinePublica(): Promise<
  { nome: string; preco: number; temDominioCustom: boolean }[]
> {
  const planos = await prisma.plan.findMany({
    where: {
      ativo: true,
      oculto: false,
      NOT: { nome: { equals: TRIAL_PLAN_NOME, mode: "insensitive" } },
    },
    orderBy: { preco: "asc" },
    select: { nome: true, preco: true, temDominioCustom: true },
  });
  return planos.map((p) => ({
    nome: p.nome,
    preco: Number(p.preco),
    temDominioCustom: p.temDominioCustom,
  }));
}

export async function resolverPlanoParaCadastro(
  planId?: string | null,
): Promise<Plan | null> {
  if (planId) {
    const plano = await prisma.plan.findFirst({
      where: { id: planId, ativo: true, oculto: false },
    });

    if (plano) {
      return plano;
    }
  }

  return obterPlanoMaisBarato();
}

/** Plano interno de trial (oculto na vitrine pública). */
export async function obterPlanoTrial(): Promise<Plan> {
  const existente = await prisma.plan.findFirst({
    where: { nome: TRIAL_PLAN_NOME, oculto: true },
  });

  if (existente) {
    if (!existente.ativo) {
      return prisma.plan.update({
        where: { id: existente.id },
        data: { ativo: true },
      });
    }
    return existente;
  }

  return prisma.plan.create({
    data: {
      nome: TRIAL_PLAN_NOME,
      preco: 0,
      descricao: "Período de teste",
      oculto: true,
      ativo: true,
      maxUnidades: 1,
      temDominioCustom: false,
      temCrmWhatsapp: false,
    },
  });
}
