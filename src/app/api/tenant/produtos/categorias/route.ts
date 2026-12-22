import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  getUnidadeIdForCreate,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { scopeId, scopeType } = await resolveQueryScope(auth.account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const categorias = await prisma.produtoCategoria.findMany({
    where: scopeWhere,
    orderBy: { nome: "asc" },
    include: { _count: { select: { produtos: true } } },
  });

  return NextResponse.json({
    categorias: categorias.map((c) => ({
      id: c.id,
      nome: c.nome,
      totalProdutos: c._count.produtos,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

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

  const unidadeId = await getUnidadeIdForCreate(auth.account.id);

  const categoria = await prisma.produtoCategoria.create({
    data: { accountId: auth.account.id, unidadeId, nome },
  });

  return NextResponse.json({
    categoria: { id: categoria.id, nome: categoria.nome },
  });
}
