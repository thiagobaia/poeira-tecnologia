import {
  endOfDayBR,
  pad2,
  parseDateKey,
  startOfDayBR,
  toDateKey,
} from "@/lib/agenda-date";
import type { PainelEsteticaExtras } from "@/lib/estetica-insights";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  resolveQueryScope,
  type ScopeWhere,
} from "@/lib/unidade-scope";

function inicioMesDe(hojeKey: string, offset = 0): Date {
  const [ano, mes] = hojeKey.split("-").map(Number);
  const total = ano * 12 + (mes - 1) + offset;
  return startOfDayBR(`${Math.floor(total / 12)}-${pad2((total % 12) + 1)}-01`);
}

function intervaloUltimosDias(hojeKey: string, dias: number) {
  const inicio = parseDateKey(hojeKey);
  inicio.setDate(inicio.getDate() - (dias - 1));
  return { inicio: startOfDayBR(toDateKey(inicio)), fim: endOfDayBR(hojeKey) };
}

function taxaDe(total: number, parte: number): number | null {
  return total === 0 ? null : Math.round((parte / total) * 100);
}

async function receitaNoPeriodo(
  scopeWhere: ScopeWhere,
  inicio: Date,
  fim: Date,
): Promise<number> {
  const result = await prisma.movimentoFinanceiro.aggregate({
    where: {
      ...scopeWhere,
      tipo: "RECEITA",
      data: { gte: inicio, lte: fim },
    },
    _sum: { valor: true },
  });
  return Number(result._sum.valor ?? 0);
}

export async function buscarExtrasEstetica(
  accountId: string,
  hojeKey: string,
): Promise<PainelEsteticaExtras> {
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const legacyScopeWhere = buildScopeWhereWithLegacy(
    accountId,
    scopeId,
    scopeType,
  );
  const fichaWhere = unidadeId
    ? { unidadeId }
    : { unidade: { accountId } };

  const agora = new Date();
  const inicioMes = inicioMesDe(hojeKey);
  const inicioMesAnterior = inicioMesDe(hojeKey, -1);
  const { inicio: inicioSemana, fim: fimHoje } = intervaloUltimosDias(hojeKey, 7);
  const ha90 = new Date(agora);
  ha90.setDate(ha90.getDate() - 90);
  const ha60 = new Date(agora);
  ha60.setDate(ha60.getDate() - 60);
  const ha365 = new Date(agora);
  ha365.setDate(ha365.getDate() - 365);
  const em15dias = new Date(agora);
  em15dias.setDate(em15dias.getDate() + 15);

  const [
    clientesAntes,
    clientesNoMes,
    gruposCompareceu,
    avaliacao,
    avaliacoes5EstrelasMes,
    atendimentosSemana,
    atendimentosMes,
    agendamentosMes,
    agendamentosMesAnterior,
    receitaSemana,
    receitaMes,
    compareceuMes,
    portfolioPublico,
    pacotesVendidosMes,
    sessoesAtivas,
    sessoesVencendo,
    planosVendidosMes,
    siteConfig,
    clientesAtivosRaw,
    anamnesesClientes,
    termosClientes,
    retornosAgendadosRaw,
    ultimaVisitaRaw,
  ] = await Promise.all([
    prisma.agendamento.findMany({
      where: { ...legacyScopeWhere, dataHoraInicio: { lt: inicioMes } },
      distinct: ["clienteId"],
      select: { clienteId: true },
    }),
    prisma.agendamento.findMany({
      where: { ...legacyScopeWhere, dataHoraInicio: { gte: inicioMes } },
      distinct: ["clienteId"],
      select: { clienteId: true },
    }),
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: { ...legacyScopeWhere, status: "COMPARECEU" },
      _count: { id: true },
    }),
    prisma.avaliacao.aggregate({
      where: { ...legacyScopeWhere, visivel: true },
      _avg: { nota: true },
    }),
    prisma.avaliacao.count({
      where: {
        ...legacyScopeWhere,
        visivel: true,
        nota: 5,
        criadaEm: { gte: inicioMes, lte: agora },
      },
    }),
    prisma.agendamento.count({
      where: {
        ...legacyScopeWhere,
        dataHoraInicio: { gte: inicioSemana, lte: fimHoje },
      },
    }),
    prisma.agendamento.count({
      where: {
        ...legacyScopeWhere,
        dataHoraInicio: { gte: inicioMes, lte: agora },
      },
    }),
    prisma.agendamento.groupBy({
      by: ["status"],
      where: {
        ...legacyScopeWhere,
        dataHoraInicio: { gte: inicioMes, lte: agora },
      },
      _count: { id: true },
    }),
    prisma.agendamento.groupBy({
      by: ["status"],
      where: {
        ...legacyScopeWhere,
        dataHoraInicio: { gte: inicioMesAnterior, lt: inicioMes },
      },
      _count: { id: true },
    }),
    receitaNoPeriodo(scopeWhere, inicioSemana, fimHoje),
    receitaNoPeriodo(scopeWhere, inicioMes, agora),
    prisma.agendamento.count({
      where: {
        ...legacyScopeWhere,
        status: "COMPARECEU",
        dataHoraInicio: { gte: inicioMes, lte: agora },
      },
    }),
    prisma.portfolioItem.count({
      where: { ...scopeWhere, publicoOnePage: true },
    }),
    prisma.pacoteSessoes.count({
      where: { ...fichaWhere, criadoEm: { gte: inicioMes, lte: agora } },
    }),
    prisma.pacoteSessoes.findMany({
      where: { ...fichaWhere, status: "ATIVO" },
      select: { totalSessoes: true, sessoesUsadas: true },
    }),
    prisma.pacoteSessoes.count({
      where: {
        ...fichaWhere,
        status: "ATIVO",
        validade: { gte: agora, lte: em15dias },
      },
    }),
    prisma.planoAssinatura.count({
      where: {
        ...legacyScopeWhere,
        criadoEm: { gte: inicioMes, lte: agora },
        status: { not: "CANCELADA" },
      },
    }),
    unidadeId
      ? prisma.tenantSiteConfig.findUnique({
          where: { unidadeId },
          select: { mostrarServicos: true },
        })
      : Promise.resolve(null),
    prisma.agendamento.findMany({
      where: {
        ...legacyScopeWhere,
        status: "COMPARECEU",
        dataHoraInicio: { gte: ha90, lte: agora },
      },
      distinct: ["clienteId"],
      select: { clienteId: true },
    }),
    prisma.anamneseResposta.findMany({
      where: fichaWhere,
      distinct: ["clienteId"],
      select: { clienteId: true },
    }),
    prisma.termoAceite.findMany({
      where: fichaWhere,
      distinct: ["clienteId"],
      select: { clienteId: true },
    }),
    prisma.agendamento.findMany({
      where: {
        ...legacyScopeWhere,
        status: { in: ["CONFIRMADO", "AGUARDANDO"] },
        dataHoraInicio: { gt: agora },
      },
      distinct: ["clienteId"],
      select: { clienteId: true },
    }),
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: {
        ...legacyScopeWhere,
        status: "COMPARECEU",
        dataHoraInicio: { gte: ha365, lte: agora },
      },
      _max: { dataHoraInicio: true },
    }),
  ]);

  const idsAntes = new Set(clientesAntes.map((item) => item.clienteId));
  const clientesNovosMes = clientesNoMes.filter(
    (item) => !idsAntes.has(item.clienteId),
  ).length;
  const comVisita = gruposCompareceu.length;
  const comRetorno = gruposCompareceu.filter((item) => item._count.id >= 2)
    .length;
  const totalMes = agendamentosMes.reduce((acc, item) => acc + item._count.id, 0);
  const canceladosMes =
    agendamentosMes.find((item) => item.status === "CANCELADO")?._count.id ?? 0;
  const totalMesAnterior = agendamentosMesAnterior.reduce(
    (acc, item) => acc + item._count.id,
    0,
  );
  const canceladosMesAnterior =
    agendamentosMesAnterior.find((item) => item.status === "CANCELADO")
      ?._count.id ?? 0;
  const sessoesRestantes = sessoesAtivas.reduce(
    (acc, item) => acc + Math.max(0, item.totalSessoes - item.sessoesUsadas),
    0,
  );
  const idsAtivos = new Set(clientesAtivosRaw.map((item) => item.clienteId));
  const idsComAnamnese = new Set(anamnesesClientes.map((item) => item.clienteId));
  const idsComTermo = new Set(termosClientes.map((item) => item.clienteId));
  const idsComHistorico = new Set(gruposCompareceu.map((item) => item.clienteId));
  const idsComFuturo = new Set(retornosAgendadosRaw.map((item) => item.clienteId));

  return {
    clientesNovosMes,
    taxaRetorno:
      comVisita > 0 ? Math.round((comRetorno / comVisita) * 100) : null,
    avaliacaoMedia:
      avaliacao._avg.nota != null ? Number(avaliacao._avg.nota) : null,
    avaliacoes5EstrelasMes,
    atendimentosSemana,
    atendimentosMes,
    receitaSemana,
    receitaMes,
    taxaCancelamento: taxaDe(totalMes, canceladosMes),
    taxaCancelamentoMesAnterior: taxaDe(
      totalMesAnterior,
      canceladosMesAnterior,
    ),
    ticketMedio: compareceuMes > 0 ? receitaMes / compareceuMes : null,
    portfolioPublico,
    pacotesVendidosMes: pacotesVendidosMes + planosVendidosMes,
    sessoesRestantes,
    sessoesVencendo15d: sessoesVencendo,
    anamnesesPendentes: [...idsAtivos].filter((id) => !idsComAnamnese.has(id))
      .length,
    termosPendentes: [...idsAtivos].filter((id) => !idsComTermo.has(id)).length,
    clientesRetornoAgendado: retornosAgendadosRaw.filter((item) =>
      idsComHistorico.has(item.clienteId),
    ).length,
    clientesInativos60d: ultimaVisitaRaw.filter((item) => {
      const ultima = item._max.dataHoraInicio;
      if (!ultima || ultima > ha60) return false;
      return !idsComFuturo.has(item.clienteId);
    }).length,
    agendamentoOnlineAtivo: siteConfig?.mostrarServicos !== false,
    clientesAtivos: idsAtivos.size,
    anamnesesPreenchidas: [...idsAtivos].filter((id) => idsComAnamnese.has(id))
      .length,
  };
}
