import { prisma } from "@/lib/prisma";
import {
  calcDiasSemVenda,
  calcEmPromocao,
  calcGiroEstoque,
  calcPrecoAtual,
  decimalToNumber,
} from "@/lib/produtos-helpers";
import type { MovimentacaoTipo, Prisma } from "@/generated/prisma/client";
import type { ScopeWhere } from "@/lib/unidade-scope";

const TRINTA_DIAS_MS = 30 * 24 * 60 * 60 * 1000;

export function getTrintaDiasAtras(now = new Date()) {
  return new Date(now.getTime() - TRINTA_DIAS_MS);
}

type ProdutoComRelacoes = Prisma.ProdutoGetPayload<{
  include: {
    categoria: true;
    variacoes: true;
    _count: { select: { vendas: true; reservas: true } };
  };
}>;

export async function fetchVendasStatsPorProduto(
  scopeWhere: ScopeWhere,
  produtoIds: string[],
  desde: Date,
) {
  if (produtoIds.length === 0) {
    return new Map<string, { total30d: number; ultimaVenda: Date | null }>();
  }

  const produtoFilter = { produto: scopeWhere };

  const vendas = await prisma.vendaProduto.findMany({
    where: {
      ...produtoFilter,
      produtoId: { in: produtoIds },
      vendidoEm: { gte: desde },
    },
    select: {
      produtoId: true,
      quantidade: true,
      vendidoEm: true,
    },
    orderBy: { vendidoEm: "desc" },
  });

  const ultimasVendas = await prisma.vendaProduto.findMany({
    where: { ...produtoFilter, produtoId: { in: produtoIds } },
    select: { produtoId: true, vendidoEm: true },
    orderBy: { vendidoEm: "desc" },
    distinct: ["produtoId"],
  });

  const map = new Map<string, { total30d: number; ultimaVenda: Date | null }>();

  for (const id of produtoIds) {
    map.set(id, { total30d: 0, ultimaVenda: null });
  }

  for (const v of vendas) {
    const entry = map.get(v.produtoId)!;
    entry.total30d += v.quantidade;
  }

  for (const v of ultimasVendas) {
    const entry = map.get(v.produtoId);
    if (entry) entry.ultimaVenda = v.vendidoEm;
  }

  return map;
}

export function serializeProduto(
  produto: ProdutoComRelacoes,
  stats: { total30d: number; ultimaVenda: Date | null },
  now = new Date(),
) {
  const emPromocao = calcEmPromocao(produto, now);
  const precoAtual = calcPrecoAtual(produto, now);
  const diasSemVenda = calcDiasSemVenda(stats.ultimaVenda, now);
  const giroEstoque = calcGiroEstoque(stats.total30d, produto.estoque);

  return {
    id: produto.id,
    nome: produto.nome,
    descricao: produto.descricao,
    foto: produto.foto,
    linkexterno: produto.linkexterno,
    precoVenda: Number(produto.precoVenda),
    precoCusto: decimalToNumber(produto.precoCusto),
    precoPromo: decimalToNumber(produto.precoPromo),
    promoInicio: produto.promoInicio?.toISOString() ?? null,
    promoFim: produto.promoFim?.toISOString() ?? null,
    estoque: produto.estoque,
    estoqueMinimo: produto.estoqueMinimo,
    ativo: produto.ativo,
    destaque: produto.destaque,
    categoriaId: produto.categoriaId,
    categoria: produto.categoria
      ? { id: produto.categoria.id, nome: produto.categoria.nome }
      : null,
    variacoes: produto.variacoes
      .filter((v) => v.ativo)
      .map((v) => ({
        id: v.id,
        nome: v.nome,
        precoVenda: decimalToNumber(v.precoVenda),
        precoCusto: decimalToNumber(v.precoCusto),
        estoque: v.estoque,
        ativo: v.ativo,
      })),
    _count: produto._count,
    emPromocao,
    precoAtual,
    totalVendido30dias: stats.total30d,
    diasSemVenda,
    giroEstoque,
  };
}

export async function atualizarDestaqueMaisVendido(scopeWhere: ScopeWhere) {
  const desde = getTrintaDiasAtras();
  const agrupado = await prisma.vendaProduto.groupBy({
    by: ["produtoId"],
    where: { produto: scopeWhere, vendidoEm: { gte: desde } },
    _sum: { quantidade: true },
    orderBy: { _sum: { quantidade: "desc" } },
    take: 1,
  });

  const topId = agrupado[0]?.produtoId ?? null;

  await prisma.produto.updateMany({
    where: scopeWhere,
    data: { destaque: false },
  });

  if (topId) {
    await prisma.produto.update({
      where: { id: topId },
      data: { destaque: true },
    });
  }
}

export async function aplicarSaidaEstoque(
  tx: Prisma.TransactionClient,
  params: {
    accountId: string;
    produtoId: string;
    variacaoId?: string | null;
    quantidade: number;
    motivo?: string;
    vendaId?: string;
  },
) {
  const { accountId, produtoId, variacaoId, quantidade, motivo, vendaId } = params;

  if (variacaoId) {
    const variacao = await tx.produtoVariacao.findFirst({
      where: { id: variacaoId, produtoId },
    });
    if (!variacao) throw new Error("Variação não encontrada.");
    if (variacao.estoque < quantidade) {
      throw new Error("Estoque insuficiente para esta variação.");
    }
    await tx.produtoVariacao.update({
      where: { id: variacaoId },
      data: { estoque: variacao.estoque - quantidade },
    });
  } else {
    const produto = await tx.produto.findFirst({
      where: { id: produtoId, accountId },
    });
    if (!produto) throw new Error("Produto não encontrado.");
    if (produto.estoque < quantidade) {
      throw new Error("Estoque insuficiente.");
    }
    await tx.produto.update({
      where: { id: produtoId },
      data: { estoque: produto.estoque - quantidade },
    });
  }

  await tx.movimentacaoEstoque.create({
    data: {
      accountId,
      produtoId,
      variacaoId: variacaoId ?? null,
      tipo: "SAIDA",
      quantidade,
      motivo: motivo ?? null,
      vendaId: vendaId ?? null,
    },
  });
}

export async function aplicarEntradaEstoque(
  tx: Prisma.TransactionClient,
  params: {
    accountId: string;
    produtoId: string;
    variacaoId?: string | null;
    quantidade: number;
    tipo: Extract<MovimentacaoTipo, "ENTRADA" | "AJUSTE">;
    motivo?: string;
  },
) {
  const { accountId, produtoId, variacaoId, quantidade, tipo, motivo } = params;

  if (variacaoId) {
    const variacao = await tx.produtoVariacao.findFirst({
      where: { id: variacaoId, produtoId },
    });
    if (!variacao) throw new Error("Variação não encontrada.");
    const novoEstoque =
      tipo === "AJUSTE" ? quantidade : variacao.estoque + quantidade;
    if (novoEstoque < 0) throw new Error("Estoque não pode ser negativo.");
    await tx.produtoVariacao.update({
      where: { id: variacaoId },
      data: { estoque: novoEstoque },
    });
  } else {
    const produto = await tx.produto.findFirst({
      where: { id: produtoId, accountId },
    });
    if (!produto) throw new Error("Produto não encontrado.");
    const novoEstoque =
      tipo === "AJUSTE" ? quantidade : produto.estoque + quantidade;
    if (novoEstoque < 0) throw new Error("Estoque não pode ser negativo.");
    await tx.produto.update({
      where: { id: produtoId },
      data: { estoque: novoEstoque },
    });
  }

  await tx.movimentacaoEstoque.create({
    data: {
      accountId,
      produtoId,
      variacaoId: variacaoId ?? null,
      tipo,
      quantidade,
      motivo: motivo ?? null,
    },
  });
}
