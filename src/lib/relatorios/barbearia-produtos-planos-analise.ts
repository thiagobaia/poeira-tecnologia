import { prisma } from "@/lib/prisma";
import type { ScopeWhere } from "@/lib/unidade-scope";

export type ProdutosAnalise = {
  totalVendas: number;
  receitaProdutos: number;
  ticketMedioProduto: number;
  topProdutos: Array<{
    nome: string;
    quantidade: number;
    receita: number;
  }>;
};

export type PlanosAnalise = {
  receitaPlanos: number;
  totalAssinaturasAtivas: number;
  totalUsosPeriodo: number;
  topPlanos: Array<{
    nome: string;
    assinantes: number;
    receita: number;
    usosPeriodo: number;
  }>;
};

type BuildParams = {
  scopeWhere: ScopeWhere;
  inicio: Date;
  fim: Date;
};

function parseAssinaturaId(observacao: string | null): string | null {
  if (!observacao) return null;
  const match = observacao.match(/assinatura:([^\s|]+)/);
  return match?.[1] ?? null;
}

export async function buildReceitaServicos(
  scopeWhere: ScopeWhere,
  inicio: Date,
  fim: Date,
): Promise<number> {
  const [receitaAgendamentos, receitaManualServico] = await Promise.all([
    prisma.movimentoFinanceiro.aggregate({
      where: {
        ...scopeWhere,
        tipo: "RECEITA",
        origem: "AGENDAMENTO",
        data: { gte: inicio, lte: fim },
      },
      _sum: { valor: true },
    }),
    prisma.movimentoFinanceiro.aggregate({
      where: {
        ...scopeWhere,
        tipo: "RECEITA",
        origem: "MANUAL",
        tipoReceita: "SERVICO",
        data: { gte: inicio, lte: fim },
      },
      _sum: { valor: true },
    }),
  ]);

  return (
    Number(receitaAgendamentos._sum.valor ?? 0) +
    Number(receitaManualServico._sum.valor ?? 0)
  );
}

export async function buildProdutosPlanosAnalise({
  scopeWhere,
  inicio,
  fim,
}: BuildParams): Promise<{
  produtosAnalise: ProdutosAnalise;
  planosAnalise: PlanosAnalise;
}> {
  const vendaWhere = {
    produto: scopeWhere,
    vendidoEm: { gte: inicio, lte: fim },
  };

  const [
    vendasAgg,
    vendasGrouped,
    receitaPlanosAgg,
    assinaturasAtivas,
    usosPeriodo,
    movimentosPlano,
    planos,
    assinaturasAtivasPorPlano,
    usosGrouped,
  ] = await Promise.all([
    prisma.vendaProduto.aggregate({
      where: vendaWhere,
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.vendaProduto.groupBy({
      by: ["produtoId"],
      where: vendaWhere,
      _sum: { quantidade: true, total: true },
      orderBy: { _sum: { total: "desc" } },
      take: 5,
    }),
    prisma.movimentoFinanceiro.aggregate({
      where: {
        ...scopeWhere,
        tipo: "RECEITA",
        origem: "PLANO",
        data: { gte: inicio, lte: fim },
      },
      _sum: { valor: true },
    }),
    prisma.planoAssinatura.count({
      where: { ...scopeWhere, status: "ATIVA" },
    }),
    prisma.planoUso.count({
      where: {
        assinatura: scopeWhere,
        consumidoEm: { gte: inicio, lte: fim },
      },
    }),
    prisma.movimentoFinanceiro.findMany({
      where: {
        ...scopeWhere,
        tipo: "RECEITA",
        origem: "PLANO",
        data: { gte: inicio, lte: fim },
      },
      select: { valor: true, observacao: true },
    }),
    prisma.plano.findMany({
      where: scopeWhere,
      select: { id: true, nome: true },
    }),
    prisma.planoAssinatura.groupBy({
      by: ["planoId"],
      where: { ...scopeWhere, status: "ATIVA" },
      _count: { _all: true },
    }),
    prisma.planoUso.groupBy({
      by: ["assinaturaId"],
      where: {
        assinatura: scopeWhere,
        consumidoEm: { gte: inicio, lte: fim },
      },
      _count: { _all: true },
    }),
  ]);

  const totalVendas = vendasAgg._count._all;
  const receitaProdutos = Number(vendasAgg._sum.total ?? 0);
  const ticketMedioProduto = totalVendas > 0 ? receitaProdutos / totalVendas : 0;

  const produtoIds = vendasGrouped.map((v) => v.produtoId);
  const produtosNomes =
    produtoIds.length > 0
      ? await prisma.produto.findMany({
          where: { id: { in: produtoIds } },
          select: { id: true, nome: true },
        })
      : [];
  const produtoNomeMap = new Map(produtosNomes.map((p) => [p.id, p.nome]));

  const topProdutos = vendasGrouped.map((v) => ({
    nome: produtoNomeMap.get(v.produtoId) ?? "Produto",
    quantidade: Number(v._sum.quantidade ?? 0),
    receita: Number(v._sum.total ?? 0),
  }));

  const assinantesMap = new Map(
    assinaturasAtivasPorPlano.map((g) => [g.planoId, g._count._all]),
  );

  const assinaturaIdsFromUsos = usosGrouped.map((u) => u.assinaturaId);
  const assinaturaIdsFromMov = movimentosPlano
    .map((m) => parseAssinaturaId(m.observacao))
    .filter((id): id is string => Boolean(id));
  const allAssinaturaIds = [
    ...new Set([...assinaturaIdsFromUsos, ...assinaturaIdsFromMov]),
  ];

  const assinaturas =
    allAssinaturaIds.length > 0
      ? await prisma.planoAssinatura.findMany({
          where: { id: { in: allAssinaturaIds } },
          select: { id: true, planoId: true },
        })
      : [];
  const assinaturaPlanoMap = new Map(assinaturas.map((a) => [a.id, a.planoId]));

  const usosPorPlano = new Map<string, number>();
  for (const u of usosGrouped) {
    const planoId = assinaturaPlanoMap.get(u.assinaturaId);
    if (!planoId) continue;
    usosPorPlano.set(planoId, (usosPorPlano.get(planoId) ?? 0) + u._count._all);
  }

  const receitaPorPlano = new Map<string, number>();
  for (const m of movimentosPlano) {
    const assinaturaId = parseAssinaturaId(m.observacao);
    if (!assinaturaId) continue;
    const planoId = assinaturaPlanoMap.get(assinaturaId);
    if (!planoId) continue;
    receitaPorPlano.set(
      planoId,
      (receitaPorPlano.get(planoId) ?? 0) + Number(m.valor),
    );
  }

  const topPlanos = planos
    .map((p) => ({
      nome: p.nome,
      assinantes: assinantesMap.get(p.id) ?? 0,
      receita: receitaPorPlano.get(p.id) ?? 0,
      usosPeriodo: usosPorPlano.get(p.id) ?? 0,
    }))
    .sort((a, b) => b.receita - a.receita || b.usosPeriodo - a.usosPeriodo)
    .slice(0, 5);

  return {
    produtosAnalise: {
      totalVendas,
      receitaProdutos,
      ticketMedioProduto,
      topProdutos,
    },
    planosAnalise: {
      receitaPlanos: Number(receitaPlanosAgg._sum.valor ?? 0),
      totalAssinaturasAtivas: assinaturasAtivas,
      totalUsosPeriodo: usosPeriodo,
      topPlanos,
    },
  };
}
