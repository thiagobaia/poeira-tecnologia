import {
  MENSAGEM_EXCLUSAO_HISTORICO_EXTERNO,
  produtoTemHistoricoExterno,
} from "@/lib/exclusao-historico";
import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { prisma } from "@/lib/prisma";
import {
  aplicarEntradaEstoque,
  fetchVendasStatsPorProduto,
  getTrintaDiasAtras,
  serializeProduto,
} from "@/lib/produtos-server";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { sanitizeHttpUrl } from "@/lib/http-url";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { id } = await context.params;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const existente = await prisma.produto.findFirst({
    where: { id, ...scopeWhere },
  });

  if (!existente) {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }

  const novoEstoque =
    body.estoque !== undefined ? Number(body.estoque) : existente.estoque;
  if (!Number.isFinite(novoEstoque) || novoEstoque < 0) {
    return NextResponse.json({ error: "Estoque inválido." }, { status: 400 });
  }

  const categoriaIdRaw =
    body.categoriaId !== undefined
      ? typeof body.categoriaId === "string"
        ? body.categoriaId || null
        : null
      : existente.categoriaId;
  if (categoriaIdRaw) {
    const categoria = await prisma.produtoCategoria.findFirst({
      where: { id: categoriaIdRaw, ...scopeWhere },
      select: { id: true },
    });
    if (!categoria) {
      return NextResponse.json({ error: "Categoria inválida." }, { status: 400 });
    }
  }

  try {
    const produto = await prisma.$transaction(async (tx) => {
      const updated = await tx.produto.update({
        where: { id },
        data: {
          nome: typeof body.nome === "string" ? body.nome.trim() : existente.nome,
          descricao:
            body.descricao !== undefined
              ? (typeof body.descricao === "string" ? body.descricao.trim() || null : null)
              : existente.descricao,
          foto: body.foto !== undefined ? (typeof body.foto === "string" ? body.foto || null : null) : existente.foto,
          linkexterno:
            body.linkexterno !== undefined
              ? sanitizeHttpUrl(
                  typeof body.linkexterno === "string" ? body.linkexterno : null,
                )
              : existente.linkexterno,
          categoriaId: categoriaIdRaw,
          precoVenda: body.precoVenda !== undefined ? Number(body.precoVenda) : existente.precoVenda,
          precoCusto:
            body.precoCusto !== undefined
              ? body.precoCusto != null
                ? Number(body.precoCusto)
                : null
              : existente.precoCusto,
          precoPromo:
            body.precoPromo !== undefined
              ? body.precoPromo != null
                ? Number(body.precoPromo)
                : null
              : existente.precoPromo,
          promoInicio:
            body.promoInicio !== undefined
              ? body.promoInicio
                ? new Date(String(body.promoInicio))
                : null
              : existente.promoInicio,
          promoFim:
            body.promoFim !== undefined
              ? body.promoFim
                ? new Date(String(body.promoFim))
                : null
              : existente.promoFim,
          estoque: novoEstoque,
          estoqueMinimo:
            body.estoqueMinimo !== undefined
              ? Number(body.estoqueMinimo)
              : existente.estoqueMinimo,
          destaque: body.destaque !== undefined ? Boolean(body.destaque) : existente.destaque,
          ativo: body.ativo !== undefined ? Boolean(body.ativo) : existente.ativo,
        },
        include: {
          categoria: true,
          variacoes: true,
          _count: { select: { vendas: true, reservas: true } },
        },
      });

      if (novoEstoque !== existente.estoque) {
        await aplicarEntradaEstoque(tx, {
          accountId: account.id,
          produtoId: id,
          quantidade: novoEstoque,
          tipo: "AJUSTE",
          motivo: "Ajuste manual",
        });
      }

      return updated;
    });

    const statsMap = await fetchVendasStatsPorProduto(
      scopeWhere,
      [id],
      getTrintaDiasAtras(),
    );

    return NextResponse.json({
      produto: serializeProduto(
        produto,
        statsMap.get(id) ?? { total30d: 0, ultimaVenda: null },
      ),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar produto.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { id } = await context.params;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const existente = await prisma.produto.findFirst({
    where: { id, ...scopeWhere },
    include: {
      _count: {
        select: { vendas: true, reservas: true },
      },
    },
  });

  if (!existente) {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }

  if (produtoTemHistoricoExterno(existente._count)) {
    return NextResponse.json(
      { error: MENSAGEM_EXCLUSAO_HISTORICO_EXTERNO },
      { status: 400 },
    );
  }

  await prisma.produto.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
