import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { prisma } from "@/lib/prisma";
import { aplicarEntradaEstoque } from "@/lib/produtos-server";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { NextResponse } from "next/server";
import type { MovimentacaoTipo } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { scopeId, scopeType } = await resolveQueryScope(auth.account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const produtoId = typeof body.produtoId === "string" ? body.produtoId : "";
  const tipo = typeof body.tipo === "string" ? (body.tipo as MovimentacaoTipo) : null;
  const quantidade = Number(body.quantidade);
  const motivo = typeof body.motivo === "string" ? body.motivo.trim() : "";
  const variacaoId =
    typeof body.variacaoId === "string" ? body.variacaoId || null : null;

  if (!produtoId) {
    return NextResponse.json({ error: "Produto é obrigatório." }, { status: 400 });
  }
  if (tipo !== "ENTRADA" && tipo !== "AJUSTE") {
    return NextResponse.json({ error: "Tipo deve ser ENTRADA ou AJUSTE." }, { status: 400 });
  }
  if (!Number.isFinite(quantidade) || quantidade < 0) {
    return NextResponse.json({ error: "Quantidade inválida." }, { status: 400 });
  }
  if (!motivo) {
    return NextResponse.json({ error: "Motivo é obrigatório." }, { status: 400 });
  }

  const produto = await prisma.produto.findFirst({
    where: { id: produtoId, ...scopeWhere },
  });

  if (!produto) {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      await aplicarEntradaEstoque(tx, {
        accountId: auth.account.id,
        produtoId,
        variacaoId,
        quantidade,
        tipo,
        motivo,
      });
    });

    const atualizado = await prisma.produto.findUnique({
      where: { id: produtoId },
      select: { estoque: true },
    });

    return NextResponse.json({
      success: true,
      estoque: atualizado?.estoque ?? 0,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro na movimentação.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
