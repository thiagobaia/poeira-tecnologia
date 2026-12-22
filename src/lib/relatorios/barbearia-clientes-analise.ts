import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/** Visitas válidas: COMPARECEU (REALIZADO não existe no enum StatusAgendamento deste schema). */
const STATUS_VISITA = ["COMPARECEU"] as const;

const MS_DIA = 1000 * 60 * 60 * 24;

export type ClientesAnalise = {
  resumo: {
    clientesAtendidosNoPeriodo: number;
    clientesNovosNoPeriodo: number;
    clientesRecorrentes: number;
    clientesEmRisco: number;
    clientesPerdidos: number;
  };
  topFrequencia: Array<{
    id: string;
    nome: string;
    totalVisitas: number;
    ultimaVisita: string;
    totalGasto: number;
    ticketMedio: number;
    frequenciaMediaDias: number;
  }>;
  topGasto: Array<{
    id: string;
    nome: string;
    totalGasto: number;
    totalVisitas: number;
    ultimaVisita: string;
    ticketMedio: number;
  }>;
  sumidos: Array<{
    id: string;
    nome: string;
    ultimaVisita: string;
    diasSemVisitar: number;
    totalVisitasHistorico: number;
    totalGastoHistorico: number;
  }>;
  sumidosOcultos: number;
};

function diasEntre(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / MS_DIA);
}

function calcFrequenciaMediaDias(datas: Date[]): number {
  if (datas.length < 2) return 0;
  const sorted = [...datas].sort((x, y) => x.getTime() - y.getTime());
  let total = 0;
  for (let i = 1; i < sorted.length; i++) {
    total += diasEntre(sorted[i - 1], sorted[i]);
  }
  return Math.round(total / (sorted.length - 1));
}

function nomeCliente(nomes: Map<string, string>, clienteId: string): string {
  const nome = nomes.get(clienteId)?.trim();
  return nome || "Cliente sem nome";
}

function formatIsoDate(d: Date | null | undefined): string {
  return d ? d.toISOString() : "—";
}

type BuildParams = {
  scopeWhere: Prisma.AgendamentoWhereInput;
  inicio: Date;
  fim: Date;
  profissionalId?: string | null;
};

export async function buildClientesAnalise({
  scopeWhere,
  inicio,
  fim,
  profissionalId,
}: BuildParams): Promise<ClientesAnalise> {
  const referencia = new Date() < fim ? new Date() : fim;

  const baseWhere: Prisma.AgendamentoWhereInput = {
    ...scopeWhere,
    status: { in: [...STATUS_VISITA] },
    ...(profissionalId ? { profissionalId } : {}),
  };

  const periodWhere: Prisma.AgendamentoWhereInput = {
    ...baseWhere,
    dataHoraInicio: { gte: inicio, lte: fim },
  };

  const [
    visitasPeriodo,
    primeirasVisitas,
    ultimasVisitas,
    gastosPeriodo,
    gastosHistorico,
  ] = await Promise.all([
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: periodWhere,
      _count: { id: true },
      _max: { dataHoraInicio: true },
    }),
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: baseWhere,
      _min: { dataHoraInicio: true },
    }),
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: baseWhere,
      _max: { dataHoraInicio: true },
    }),
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: periodWhere,
      _sum: { precoCobrado: true },
      _count: { id: true },
      _max: { dataHoraInicio: true },
    }),
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: baseWhere,
      _sum: { precoCobrado: true },
      _count: { id: true },
    }),
  ]);

  let clientesNovosNoPeriodo = 0;
  for (const p of primeirasVisitas) {
    const primeiro = p._min.dataHoraInicio;
    if (primeiro && primeiro >= inicio && primeiro <= fim) {
      clientesNovosNoPeriodo++;
    }
  }

  let clientesRecorrentes = 0;
  for (const v of visitasPeriodo) {
    if (v._count.id > 1) clientesRecorrentes++;
  }

  let clientesEmRisco = 0;
  let clientesPerdidos = 0;
  const sumidosTodos: Array<{
    clienteId: string;
    ultimaVisita: Date;
    diasSemVisitar: number;
  }> = [];

  for (const u of ultimasVisitas) {
    const ultima = u._max.dataHoraInicio;
    if (!ultima) continue;
    const dias = diasEntre(ultima, referencia);
    if (dias >= 31 && dias <= 60) clientesEmRisco++;
    if (dias > 90) clientesPerdidos++;
    if (dias >= 31 && dias <= 90) {
      sumidosTodos.push({ clienteId: u.clienteId, ultimaVisita: ultima, diasSemVisitar: dias });
    }
  }

  sumidosTodos.sort((a, b) => b.diasSemVisitar - a.diasSemVisitar);

  const clienteIdsNeeded = new Set<string>();
  for (const v of visitasPeriodo) clienteIdsNeeded.add(v.clienteId);
  for (const s of sumidosTodos.slice(0, 20)) clienteIdsNeeded.add(s.clienteId);

  const clientesNomes =
    clienteIdsNeeded.size > 0
      ? await prisma.cliente.findMany({
          where: { id: { in: [...clienteIdsNeeded] } },
          select: { id: true, nome: true },
          take: Math.min(clienteIdsNeeded.size, 500),
        })
      : [];

  const nomesMap = new Map(clientesNomes.map((c) => [c.id, c.nome]));

  const gastoHistMap = new Map(
    gastosHistorico.map((g) => [
      g.clienteId,
      { total: Number(g._sum.precoCobrado ?? 0), visitas: g._count.id },
    ]),
  );

  const sumidosSlice = sumidosTodos.slice(0, 20);
  const sumidos = sumidosSlice.map((s) => {
    const hist = gastoHistMap.get(s.clienteId);
    return {
      id: s.clienteId,
      nome: nomeCliente(nomesMap, s.clienteId),
      ultimaVisita: formatIsoDate(s.ultimaVisita),
      diasSemVisitar: s.diasSemVisitar,
      totalVisitasHistorico: hist?.visitas ?? 0,
      totalGastoHistorico: hist?.total ?? 0,
    };
  });

  const topFreqCandidates = [...visitasPeriodo]
    .sort((a, b) => b._count.id - a._count.id)
    .slice(0, 10);

  const topFreqIds = topFreqCandidates.map((v) => v.clienteId);

  const datasFreq =
    topFreqIds.length > 0
      ? await prisma.agendamento.findMany({
          where: { ...periodWhere, clienteId: { in: topFreqIds } },
          select: { clienteId: true, dataHoraInicio: true },
          orderBy: { dataHoraInicio: "asc" },
          take: 500,
        })
      : [];

  const datasPorCliente = new Map<string, Date[]>();
  for (const d of datasFreq) {
    const arr = datasPorCliente.get(d.clienteId) ?? [];
    arr.push(d.dataHoraInicio);
    datasPorCliente.set(d.clienteId, arr);
  }

  const gastoPeriodoMap = new Map(
    gastosPeriodo.map((g) => [
      g.clienteId,
      {
        total: Number(g._sum.precoCobrado ?? 0),
        visitas: g._count.id,
        ultima: g._max.dataHoraInicio,
      },
    ]),
  );

  const topFrequencia = topFreqCandidates.map((v) => {
    const gasto = gastoPeriodoMap.get(v.clienteId);
    const totalGasto = gasto?.total ?? 0;
    const totalVisitas = v._count.id;
    const datas = datasPorCliente.get(v.clienteId) ?? [];
    return {
      id: v.clienteId,
      nome: nomeCliente(nomesMap, v.clienteId),
      totalVisitas,
      ultimaVisita: formatIsoDate(v._max.dataHoraInicio),
      totalGasto,
      ticketMedio: totalVisitas > 0 ? totalGasto / totalVisitas : 0,
      frequenciaMediaDias: calcFrequenciaMediaDias(datas),
    };
  });

  const topGasto = [...gastosPeriodo]
    .sort(
      (a, b) =>
        Number(b._sum.precoCobrado ?? 0) - Number(a._sum.precoCobrado ?? 0),
    )
    .slice(0, 10)
    .map((g) => {
      const totalGasto = Number(g._sum.precoCobrado ?? 0);
      const totalVisitas = g._count.id;
      return {
        id: g.clienteId,
        nome: nomeCliente(nomesMap, g.clienteId),
        totalGasto,
        totalVisitas,
        ultimaVisita: formatIsoDate(g._max.dataHoraInicio),
        ticketMedio: totalVisitas > 0 ? totalGasto / totalVisitas : 0,
      };
    });

  return {
    resumo: {
      clientesAtendidosNoPeriodo: visitasPeriodo.length,
      clientesNovosNoPeriodo,
      clientesRecorrentes,
      clientesEmRisco,
      clientesPerdidos,
    },
    topFrequencia,
    topGasto,
    sumidos,
    sumidosOcultos: Math.max(0, sumidosTodos.length - 20),
  };
}
