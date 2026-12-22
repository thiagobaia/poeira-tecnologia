import { prisma } from "@/lib/prisma";

/**
 * Dados agregados para a visão geral premium de afiliados no admin.
 * Inclui séries mensais para sparklines (últimos 6 meses).
 */
export async function carregarAfiliadosOverview() {
  const agora = new Date();
  const inicioMesAtual = new Date(agora.getFullYear(), agora.getMonth(), 1);
  const inicioMesAnterior = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
  const fimMesAnterior = new Date(agora.getFullYear(), agora.getMonth(), 0, 23, 59, 59);
  const inicio6Meses = new Date(agora.getFullYear(), agora.getMonth() - 5, 1);

  const [
    totalAfiliados,
    ativos,
    inativos,
    indicacoesMes,
    indicacoesMesAnterior,
    saquesPendentes,
    saquesPagosMes,
    afiliadosSeries,
    topPorIndicacoes,
    topPorComissao,
  ] = await Promise.all([
    prisma.afiliado.count(),
    prisma.afiliado.count({ where: { status: "ATIVO" } }),
    prisma.afiliado.count({ where: { status: { not: "ATIVO" } } }),
    prisma.account.count({
      where: {
        afiliadoIndicadorId: { not: null },
        createdAt: { gte: inicioMesAtual },
      },
    }),
    prisma.account.count({
      where: {
        afiliadoIndicadorId: { not: null },
        createdAt: { gte: inicioMesAnterior, lte: fimMesAnterior },
      },
    }),
    prisma.saque.aggregate({
      where: { status: "SOLICITADO" },
      _sum: { valorSolicitado: true },
      _count: true,
    }),
    prisma.saque.aggregate({
      where: { status: "PAGO", pagoEm: { gte: inicioMesAtual } },
      _sum: { valorLiquido: true },
      _count: true,
    }),
    prisma.afiliado.findMany({
      where: { createdAt: { gte: inicio6Meses } },
      select: { createdAt: true },
    }),
    prisma.afiliado.findMany({
      where: {
        OR: [
          { totalCadastros: { gt: 0 } },
          { totalClientesAtivos: { gt: 0 } },
        ],
      },
      orderBy: [
        { totalClientesAtivos: "desc" },
        { totalCadastros: "desc" },
      ],
      take: 5,
      select: {
        id: true,
        nome: true,
        totalCadastros: true,
        totalClientesAtivos: true,
      },
    }),
    prisma.afiliado.findMany({
      orderBy: [{ totalComissaoPaga: "desc" }],
      take: 5,
      select: {
        id: true,
        nome: true,
        totalComissaoPaga: true,
        totalComissaoDisponivel: true,
      },
    }),
  ]);

  const meses: { label: string; ano: number; mes: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    meses.push({
      label: d.toLocaleDateString("pt-BR", { month: "short" }),
      ano: d.getFullYear(),
      mes: d.getMonth(),
    });
  }

  const seriesCrescimento = meses.map((m) => ({
    mes: m.label,
    valor: afiliadosSeries.filter(
      (a) =>
        a.createdAt.getFullYear() === m.ano && a.createdAt.getMonth() === m.mes,
    ).length,
  }));

  // Séries de indicações mensais
  const indicacoesSeriesRaw = await prisma.account.findMany({
    where: {
      afiliadoIndicadorId: { not: null },
      createdAt: { gte: inicio6Meses },
    },
    select: { createdAt: true },
  });
  const seriesIndicacoes = meses.map((m) => ({
    mes: m.label,
    valor: indicacoesSeriesRaw.filter(
      (a) =>
        a.createdAt.getFullYear() === m.ano && a.createdAt.getMonth() === m.mes,
    ).length,
  }));

  // Comissões pagas por mês
  const comissoesPagas = await prisma.comissao.findMany({
    where: {
      status: "PAGA",
      pagoEm: { gte: inicio6Meses },
    },
    select: { pagoEm: true, valorComissao: true },
  });
  const seriesComissoes = meses.map((m) => ({
    mes: m.label,
    valor: comissoesPagas
      .filter(
        (c) =>
          c.pagoEm &&
          c.pagoEm.getFullYear() === m.ano &&
          c.pagoEm.getMonth() === m.mes,
      )
      .reduce((acc, c) => acc + Number(c.valorComissao), 0),
  }));

  return {
    totalAfiliados,
    ativos,
    inativos,
    indicacoesMes,
    indicacoesMesAnterior,
    saquesPendentes: {
      total: saquesPendentes._count,
      valor: Number(saquesPendentes._sum.valorSolicitado ?? 0),
    },
    saquesPagosMes: {
      total: saquesPagosMes._count,
      valor: Number(saquesPagosMes._sum.valorLiquido ?? 0),
    },
    seriesCrescimento,
    seriesIndicacoes,
    seriesComissoes,
    topPorIndicacoes,
    topPorComissao: topPorComissao.map((a) => ({
      ...a,
      totalComissaoPaga: Number(a.totalComissaoPaga),
      totalComissaoDisponivel: Number(a.totalComissaoDisponivel),
    })),
  };
}
