/**
 * Elegibilidade de pacotes — lado servidor (Prisma).
 * Revalida a conta antes de qualquer alteração financeira.
 */

import { carregarSubscriptionsAcesso } from "@/lib/assinatura-acesso-server";
import {
  avaliarElegibilidadePacotes,
  MSG_PACOTES_BLOQUEADOS,
  MSG_PACOTES_INDISPONIVEIS_GENERICA,
  PACOTES_INDISPONIVEIS_PARA_CONTA,
  type ElegibilidadePacotes,
  type MotivoPacotesBloqueados,
} from "@/lib/pacotes-elegibilidade";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export {
  MSG_PACOTES_BLOQUEADOS,
  MSG_PACOTES_INDISPONIVEIS_GENERICA,
  PACOTES_INDISPONIVEIS_PARA_CONTA,
  type ElegibilidadePacotes,
  type MotivoPacotesBloqueados,
};

/**
 * Avalia no servidor se a conta pode comprar pacotes recorrentes.
 * Sempre reconsultar o banco — nunca confiar só na UI.
 */
export async function avaliarElegibilidadePacotesDaConta(
  accountId: string,
  agora: Date = new Date(),
): Promise<ElegibilidadePacotes> {
  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: { status: true },
  });

  if (!account) {
    return { elegivel: false, motivo: "cancelada_ou_sem_plano" };
  }

  const subscriptions = await carregarSubscriptionsAcesso(accountId);
  return avaliarElegibilidadePacotes(account.status, subscriptions, agora);
}

/** 403 estável quando a conta não pode comprar pacotes. */
export function respostaPacotesIndisponiveis(
  motivo: MotivoPacotesBloqueados | null,
): NextResponse {
  const error =
    (motivo ? MSG_PACOTES_BLOQUEADOS[motivo] : null) ??
    MSG_PACOTES_INDISPONIVEIS_GENERICA;

  return NextResponse.json(
    {
      error,
      code: PACOTES_INDISPONIVEIS_PARA_CONTA,
      motivo,
    },
    { status: 403 },
  );
}

/**
 * Nomes dos planos ativos (não ocultos) que incluem domínio próprio,
 * na mesma ordem da vitrine de preços (preço ascendente).
 */
export async function nomesPlanosComDominioProprio(): Promise<string[]> {
  const planos = await prisma.plan.findMany({
    where: {
      ativo: true,
      oculto: false,
      temDominioCustom: true,
    },
    orderBy: { preco: "asc" },
    select: { nome: true },
  });

  return planos.map((p) => p.nome).filter((n) => n.trim().length > 0);
}
