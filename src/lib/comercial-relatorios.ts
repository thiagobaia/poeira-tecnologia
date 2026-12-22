import type { CampanhaStatus } from "@/generated/prisma/client";
import { CAMPANHA_STATUS_LABELS } from "@/lib/campanhas-shared";
import { prisma } from "@/lib/prisma";

export type PeriodoRelatorio = "7d" | "30d" | "90d" | "custom";

export type FiltrosRelatorioComercial = {
  periodo: PeriodoRelatorio;
  inicio?: Date;
  fim?: Date;
  status?: CampanhaStatus | null;
  alvoId?: string | null;
};

export type ComercialRelatoriosData = {
  periodoLabel: string;
  inicio: string;
  fim: string;
  kpis: {
    total: number;
    aprovadas: number;
    emRevisao: number;
    rascunhos: number;
    canceladas: number;
    assinaturasComCampanha: number;
  };
  porStatus: Array<{ nome: string; status: string; valor: number; cor: string }>;
  descontos: Array<{
    id: string;
    nome: string;
    inicioEm: string;
    fimEm: string;
    status: string;
    alvos: string;
    tipoDesconto: string;
    valorDesconto: string;
    assinaturas: number;
  }>;
  timeline: Array<{ data: string; criadas: number; aprovadas: number }>;
  topPlanos: Array<{ nome: string; total: number }>;
};

const STATUS_COR: Record<string, string> = {
  RASCUNHO: "var(--slate)",
  EM_REVISAO: "var(--status-aguardando)",
  APROVADA: "var(--success)",
  REVISAO_SOLICITADA: "var(--ember)",
  CANCELADA: "var(--error)",
};

function resolverJanela(filtros: FiltrosRelatorioComercial): {
  inicio: Date;
  fim: Date;
  label: string;
} {
  const fim = filtros.fim ?? new Date();
  if (filtros.periodo === "custom" && filtros.inicio) {
    return {
      inicio: filtros.inicio,
      fim,
      label: "Personalizado",
    };
  }
  const dias =
    filtros.periodo === "7d" ? 7 : filtros.periodo === "90d" ? 90 : 30;
  const inicio = new Date(fim.getTime() - dias * 24 * 60 * 60 * 1000);
  return {
    inicio,
    fim,
    label:
      dias === 7
        ? "Últimos 7 dias"
        : dias === 90
          ? "Últimos 90 dias"
          : "Últimos 30 dias",
  };
}

function fmtDia(d: Date) {
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

export async function carregarRelatoriosComercial(
  filtros: FiltrosRelatorioComercial,
): Promise<ComercialRelatoriosData> {
  const { inicio, fim, label } = resolverJanela(filtros);

  const whereCampanha = {
    criadaEm: { gte: inicio, lte: fim },
    ...(filtros.status ? { status: filtros.status } : {}),
    ...(filtros.alvoId
      ? { alvos: { some: { alvoId: filtros.alvoId } } }
      : {}),
  };

  const [campanhas, planos, pacotes, assinaturasPorCampanha] =
    await Promise.all([
      prisma.campanha.findMany({
        where: whereCampanha,
        include: {
          alvos: true,
          eventos: {
            where: { tipo: "APROVADA" },
            select: { criadaEm: true },
            orderBy: { criadaEm: "asc" },
            take: 1,
          },
        },
        orderBy: { criadaEm: "desc" },
      }),
      prisma.plan.findMany({
        select: { id: true, nome: true },
      }),
      prisma.pacote.findMany({
        select: { id: true, nome: true },
      }),
      prisma.subscription.groupBy({
        by: ["campanhaId"],
        where: { campanhaId: { not: null } },
        _count: { _all: true },
      }),
    ]);

  const nomeAlvo = new Map<string, string>();
  for (const p of planos) nomeAlvo.set(p.id, p.nome);
  for (const p of pacotes) nomeAlvo.set(p.id, p.nome);

  const usos = new Map<string, number>();
  for (const g of assinaturasPorCampanha) {
    if (g.campanhaId) usos.set(g.campanhaId, g._count._all);
  }

  const contagemStatus: Record<string, number> = {
    RASCUNHO: 0,
    EM_REVISAO: 0,
    APROVADA: 0,
    REVISAO_SOLICITADA: 0,
    CANCELADA: 0,
  };
  for (const c of campanhas) {
    contagemStatus[c.status] = (contagemStatus[c.status] ?? 0) + 1;
  }

  const porStatus = (
    Object.keys(contagemStatus) as CampanhaStatus[]
  ).map((status) => ({
    nome: CAMPANHA_STATUS_LABELS[status] ?? status,
    status,
    valor: contagemStatus[status] ?? 0,
    cor: STATUS_COR[status] ?? "var(--slate)",
  }));

  const descontos = campanhas.map((c) => {
    const alvosDesc = c.alvos
      .map((a) => {
        const nome = nomeAlvo.get(a.alvoId) ?? a.alvoId.slice(0, 8);
        const tipo =
          a.tipoDesconto === "PERCENTUAL"
            ? `${Number(a.valorDesconto)}%`
            : `R$ ${Number(a.valorDesconto).toFixed(2)}`;
        return `${nome} (${tipo})`;
      })
      .join("; ");
    const primeiro = c.alvos[0];
    return {
      id: c.id,
      nome: c.nome,
      inicioEm: c.inicioEm.toISOString(),
      fimEm: c.fimEm.toISOString(),
      status: CAMPANHA_STATUS_LABELS[c.status] ?? c.status,
      alvos: alvosDesc || "—",
      tipoDesconto: primeiro?.tipoDesconto ?? "—",
      valorDesconto: primeiro
        ? String(Number(primeiro.valorDesconto))
        : "—",
      assinaturas: usos.get(c.id) ?? 0,
    };
  });

  // Timeline diária: criadas vs aprovadas no período
  const diasMap = new Map<string, { criadas: number; aprovadas: number }>();
  const cursor = new Date(inicio);
  cursor.setHours(0, 0, 0, 0);
  const fimDia = new Date(fim);
  fimDia.setHours(23, 59, 59, 999);
  while (cursor <= fimDia) {
    diasMap.set(fmtDia(cursor), { criadas: 0, aprovadas: 0 });
    cursor.setDate(cursor.getDate() + 1);
  }
  for (const c of campanhas) {
    const key = fmtDia(c.criadaEm);
    const slot = diasMap.get(key);
    if (slot) slot.criadas += 1;
    const aprovEv = c.eventos[0];
    if (aprovEv) {
      const keyA = fmtDia(aprovEv.criadaEm);
      const slotA = diasMap.get(keyA);
      if (slotA) slotA.aprovadas += 1;
    }
  }
  const timeline = Array.from(diasMap.entries()).map(([data, v]) => ({
    data,
    criadas: v.criadas,
    aprovadas: v.aprovadas,
  }));

  // Top planos por quantidade de alvos de campanha no período
  const planoCount = new Map<string, number>();
  for (const c of campanhas) {
    for (const a of c.alvos) {
      if (a.tipoAlvo !== "PLANO") continue;
      planoCount.set(a.alvoId, (planoCount.get(a.alvoId) ?? 0) + 1);
    }
  }
  const topPlanos = Array.from(planoCount.entries())
    .map(([id, total]) => ({
      nome: nomeAlvo.get(id) ?? id.slice(0, 8),
      total,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const assinaturasComCampanha = Array.from(usos.values()).reduce(
    (s, n) => s + n,
    0,
  );

  return {
    periodoLabel: label,
    inicio: inicio.toISOString(),
    fim: fim.toISOString(),
    kpis: {
      total: campanhas.length,
      aprovadas: contagemStatus.APROVADA ?? 0,
      emRevisao: contagemStatus.EM_REVISAO ?? 0,
      rascunhos: contagemStatus.RASCUNHO ?? 0,
      canceladas: contagemStatus.CANCELADA ?? 0,
      assinaturasComCampanha,
    },
    porStatus,
    descontos,
    timeline,
    topPlanos,
  };
}
