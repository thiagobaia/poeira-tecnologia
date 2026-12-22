import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { prisma } from "@/lib/prisma";
import {
  aplicarEntradaEstoque,
  fetchVendasStatsPorProduto,
  getTrintaDiasAtras,
  serializeProduto,
} from "@/lib/produtos-server";
import {
  buildScopeWhere,
  getUnidadeIdForCreate,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { sanitizeHttpUrl } from "@/lib/http-url";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const { searchParams } = new URL(request.url);
  const incluirInativos = searchParams.get("incluirInativos") === "true";
  const incluirMovimentacoes = searchParams.get("movimentacoes") === "true";

  const produtos = await prisma.produto.findMany({
    where: {
      ...scopeWhere,
      ...(incluirInativos ? {} : { ativo: true }),
    },
    include: {
      categoria: true,
      variacoes: { orderBy: { nome: "asc" } },
      _count: { select: { vendas: true, reservas: true } },
    },
    orderBy: [{ destaque: "desc" }, { nome: "asc" }],
  });

  const desde = getTrintaDiasAtras();
  const statsMap = await fetchVendasStatsPorProduto(
    scopeWhere,
    produtos.map((p) => p.id),
    desde,
  );

  const categorias = await prisma.produtoCategoria.findMany({
    where: scopeWhere,
    orderBy: { nome: "asc" },
  });

  let movimentacoes: Array<{
    id: string;
    produtoId: string;
    produtoNome: string;
    variacaoId: string | null;
    tipo: string;
    quantidade: number;
    motivo: string | null;
    criadoEm: string;
  }> = [];

  if (incluirMovimentacoes) {
    const rows = await prisma.movimentacaoEstoque.findMany({
      where: { produto: scopeWhere },
      include: { produto: { select: { nome: true } } },
      orderBy: { criadoEm: "desc" },
      take: 100,
    });
    movimentacoes = rows.map((m) => ({
      id: m.id,
      produtoId: m.produtoId,
      produtoNome: m.produto.nome,
      variacaoId: m.variacaoId,
      tipo: m.tipo,
      quantidade: m.quantidade,
      motivo: m.motivo,
      criadoEm: m.criadoEm.toISOString(),
    }));
  }

  const ultimasMovPorProduto = incluirMovimentacoes
    ? await prisma.movimentacaoEstoque.findMany({
        where: { produto: scopeWhere },
        orderBy: { criadoEm: "desc" },
        distinct: ["produtoId"],
        select: { produtoId: true, criadoEm: true, tipo: true },
      })
    : [];

  const ultimaMovMap = new Map(
    ultimasMovPorProduto.map((m) => [m.produtoId, m]),
  );

  return NextResponse.json({
    produtos: produtos.map((p) => {
      const serialized = serializeProduto(p, statsMap.get(p.id) ?? { total30d: 0, ultimaVenda: null });
      const ultima = ultimaMovMap.get(p.id);
      return {
        ...serialized,
        ultimaMovimentacao: ultima
          ? { tipo: ultima.tipo, criadoEm: ultima.criadoEm.toISOString() }
          : null,
      };
    }),
    categorias: categorias.map((c) => ({
      id: c.id,
      nome: c.nome,
    })),
    movimentacoes,
  });
}

export async function POST(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const nome = typeof body.nome === "string" ? body.nome.trim() : "";
  if (!nome) {
    return NextResponse.json({ error: "Nome é obrigatório." }, { status: 400 });
  }

  const precoVenda = Number(body.precoVenda);
  if (!Number.isFinite(precoVenda) || precoVenda < 0) {
    return NextResponse.json({ error: "Preço de venda inválido." }, { status: 400 });
  }

  const estoqueInicial = Number(body.estoque ?? 0);
  const estoqueMinimo = Number(body.estoqueMinimo ?? 5);
  const variacoes = Array.isArray(body.variacoes) ? body.variacoes : [];

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhere(scopeId, scopeType);
    const unidadeId = await getUnidadeIdForCreate(account.id);

    const categoriaIdRaw =
      typeof body.categoriaId === "string" ? body.categoriaId || null : null;
    if (categoriaIdRaw) {
      const categoria = await prisma.produtoCategoria.findFirst({
        where: { id: categoriaIdRaw, ...scopeWhere },
        select: { id: true },
      });
      if (!categoria) {
        return NextResponse.json({ error: "Categoria inválida." }, { status: 400 });
      }
    }

    const produto = await prisma.$transaction(async (tx) => {
      const created = await tx.produto.create({
        data: {
          accountId: account.id,
          unidadeId,
          nome,
          descricao: typeof body.descricao === "string" ? body.descricao.trim() || null : null,
          foto: typeof body.foto === "string" ? body.foto || null : null,
          linkexterno: sanitizeHttpUrl(
            typeof body.linkexterno === "string" ? body.linkexterno : null,
          ),
          categoriaId: categoriaIdRaw,
          precoVenda,
          precoCusto: body.precoCusto != null ? Number(body.precoCusto) : null,
          precoPromo: body.precoPromo != null ? Number(body.precoPromo) : null,
          promoInicio: body.promoInicio ? new Date(String(body.promoInicio)) : null,
          promoFim: body.promoFim ? new Date(String(body.promoFim)) : null,
          estoque: 0,
          estoqueMinimo,
          ativo: true,
          destaque: false,
          variacoes: {
            create: variacoes
              .filter((v: Record<string, unknown>) => typeof v.nome === "string" && v.nome.trim())
              .map((v: Record<string, unknown>) => ({
                nome: String(v.nome).trim(),
                precoVenda: v.precoVenda != null ? Number(v.precoVenda) : null,
                precoCusto: v.precoCusto != null ? Number(v.precoCusto) : null,
                estoque: Number(v.estoque ?? 0),
                ativo: true,
              })),
          },
        },
        include: {
          categoria: true,
          variacoes: true,
          _count: { select: { vendas: true, reservas: true } },
        },
      });

      if (estoqueInicial > 0) {
        await aplicarEntradaEstoque(tx, {
          accountId: account.id,
          produtoId: created.id,
          quantidade: estoqueInicial,
          tipo: "ENTRADA",
          motivo: "Estoque inicial",
        });
      }

      return created;
    });

    return NextResponse.json({
      produto: serializeProduto(produto, { total30d: 0, ultimaVenda: null }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao criar produto.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
