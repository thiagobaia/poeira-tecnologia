import "server-only";

import { PlanType, SubscriptionStatus } from "@/generated/prisma/client";
import type { NichoValue } from "@/lib/nicho";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";

/**
 * Fundador em lotes, como ingresso de show.
 *
 * Cada lote é um plano `tipo = FUNDADOR` com número (`lote`), `maxVagas` e
 * preço próprio. As vagas são contadas POR NICHO: o lote ativo de um nicho é o
 * de menor número que ainda tem vaga nele. Esgotou o lote 1 na barbearia, a
 * barbearia passa pro lote 2; pet shop e estética seguem no lote 1.
 *
 * Vaga usada = assinatura ATIVA (pagante) do lote numa conta do nicho, a mesma
 * regra de antes dos lotes. Encerrado pelo admin (ou sem lote com vaga) = sem
 * Fundador naquele nicho.
 *
 * Home, quiz da barbearia e admin leem tudo daqui.
 */

/** Vagas por nicho quando o lote não tem `maxVagas` definido. */
export const VAGAS_LOTE_PADRAO = 15;
/** Reserva feita no começo do cadastro da home segura a vaga por 30 min. */
export const RESERVA_VALIDADE_MS = 30 * 60 * 1000;

export const NICHOS_FUNDADOR = ["BARBEARIA", "PETSHOP", "ESTETICA"] as const;
export type NichoFundador = (typeof NICHOS_FUNDADOR)[number];

export function isNichoFundador(valor: unknown): valor is NichoFundador {
  return (
    typeof valor === "string" &&
    (NICHOS_FUNDADOR as readonly string[]).includes(valor)
  );
}

export type LoteAtivo = {
  planoId: string;
  nomePlano: string;
  preco: number;
  lote: number;
  vagasRestantes: number;
  vagasTotal: number;
};

export type LoteResumo = {
  planoId: string;
  nomePlano: string;
  preco: number;
  lote: number;
  vagasTotal: number;
  /** Vagas usadas em cada nicho. */
  usadasPorNicho: Record<NichoFundador, number>;
};

/** Lotes cadastrados (ativos), em ordem, com as vagas usadas por nicho. */
export async function listarLotesFundador(): Promise<LoteResumo[]> {
  const [planos, assinaturas] = await Promise.all([
    prisma.plan.findMany({
      where: { tipo: PlanType.FUNDADOR, ativo: true },
      orderBy: [{ lote: "asc" }, { createdAt: "asc" }],
      select: { id: true, nome: true, preco: true, lote: true, maxVagas: true },
    }),
    prisma.subscription.findMany({
      where: {
        status: SubscriptionStatus.ATIVA,
        plan: { tipo: PlanType.FUNDADOR },
      },
      select: { planId: true, account: { select: { nicho: true } } },
    }),
  ]);

  return planos.map((p, i) => {
    const usadasPorNicho = { BARBEARIA: 0, PETSHOP: 0, ESTETICA: 0 };
    for (const a of assinaturas) {
      if (a.planId === p.id && isNichoFundador(a.account.nicho)) {
        usadasPorNicho[a.account.nicho]++;
      }
    }
    return {
      planoId: p.id,
      nomePlano: p.nome,
      preco: Number(p.preco),
      lote: p.lote ?? i + 1,
      vagasTotal: p.maxVagas ?? VAGAS_LOTE_PADRAO,
      usadasPorNicho,
    };
  });
}

function loteAtivoDe(lotes: LoteResumo[], nicho: NichoFundador): LoteAtivo | null {
  for (const l of lotes) {
    const restantes = l.vagasTotal - l.usadasPorNicho[nicho];
    if (restantes > 0) {
      return {
        planoId: l.planoId,
        nomePlano: l.nomePlano,
        preco: l.preco,
        lote: l.lote,
        vagasRestantes: restantes,
        vagasTotal: l.vagasTotal,
      };
    }
  }
  return null;
}

/** Lote ativo de cada nicho (null = Fundador encerrado naquele nicho). */
export async function obterLotesAtivos(): Promise<
  Record<NichoFundador, LoteAtivo | null>
> {
  const [config, lotes] = await Promise.all([
    getPlatformConfig(),
    listarLotesFundador(),
  ]);
  const vazio = { BARBEARIA: null, PETSHOP: null, ESTETICA: null };
  if (config.fundadorEncerrado) return vazio;
  return {
    BARBEARIA: loteAtivoDe(lotes, "BARBEARIA"),
    PETSHOP: loteAtivoDe(lotes, "PETSHOP"),
    ESTETICA: loteAtivoDe(lotes, "ESTETICA"),
  };
}

export async function obterLoteAtivo(nicho: NichoValue): Promise<LoteAtivo | null> {
  if (!isNichoFundador(nicho)) return null;
  return (await obterLotesAtivos())[nicho];
}

/**
 * Âncora de preço: nome e preço CHEIO (nunca o promocional) do plano mais
 * alto da vitrine. Os lotes têm os recursos dele.
 */
export async function obterAncoraFundador(): Promise<{
  nome: string;
  preco: number;
} | null> {
  const plano = await prisma.plan.findFirst({
    where: {
      ativo: true,
      oculto: false,
      tipo: PlanType.NORMAL,
      preco: { gt: 0 },
    },
    orderBy: { preco: "desc" },
    select: { nome: true, preco: true },
  });
  return plano ? { nome: plano.nome, preco: Number(plano.preco) } : null;
}

/** Reserva válida (não usada, dentro de 30 min) → lote dela pro nicho. */
async function loteDaReserva(
  reservaId: string,
  nicho: NichoFundador,
): Promise<string | null> {
  const reserva = await prisma.fundadorReserva.findUnique({
    where: { id: reservaId },
  });
  if (!reserva || reserva.usadaEm) return null;
  if (Date.now() - reserva.createdAt.getTime() > RESERVA_VALIDADE_MS) return null;
  const lotes = reserva.lotes as Record<string, unknown> | null;
  const planoId = lotes?.[nicho];
  if (typeof planoId !== "string") return null;
  // Lote apagado/desativado depois da reserva não vale mais.
  const existe = await prisma.plan.count({
    where: { id: planoId, tipo: PlanType.FUNDADOR, ativo: true },
  });
  return existe > 0 ? planoId : null;
}

/**
 * Lote em que uma conta nova entra: o da reserva (mesmo que o lote tenha
 * esgotado depois) ou o ativo agora. null = sem Fundador.
 */
export async function resolverLoteNoCadastro(
  nicho: NichoValue,
  reservaId?: string | null,
): Promise<string | null> {
  if (!isNichoFundador(nicho)) return null;
  const config = await getPlatformConfig();
  if (config.fundadorEncerrado) return null;
  if (reservaId) {
    const daReserva = await loteDaReserva(reservaId, nicho).catch(() => null);
    if (daReserva) return daReserva;
  }
  return (await obterLoteAtivo(nicho))?.planoId ?? null;
}

/** Cria a reserva com o lote ativo de cada nicho agora. null = nada a reservar. */
export async function criarReservaFundador(): Promise<string | null> {
  const ativos = await obterLotesAtivos();
  const lotes: Record<string, string> = {};
  for (const n of NICHOS_FUNDADOR) {
    const l = ativos[n];
    if (l) lotes[n] = l.planoId;
  }
  if (Object.keys(lotes).length === 0) return null;
  // Faxina: reservas vencidas não servem pra nada.
  await prisma.fundadorReserva
    .deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    })
    .catch(() => undefined);
  const reserva = await prisma.fundadorReserva.create({ data: { lotes } });
  return reserva.id;
}

export async function marcarReservaUsada(reservaId: string): Promise<void> {
  await prisma.fundadorReserva
    .updateMany({ where: { id: reservaId, usadaEm: null }, data: { usadaEm: new Date() } })
    .catch(() => undefined);
}
