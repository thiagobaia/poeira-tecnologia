import { resolveStoreTenant } from "@/lib/store-tenant";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);
  const tenant = await resolveStoreTenant(slug, searchParams.get("unidadeId"));

  if (!tenant) {
    return NextResponse.json({ error: "Negócio não encontrado." }, { status: 404 });
  }

  const servicos = await prisma.servico.findMany({
    where: { ...tenant.scopeWhere, ativo: true },
    orderBy: [{ categoria: "asc" }, { nome: "asc" }],
    select: {
      id: true,
      nome: true,
      descricao: true,
      categoria: true,
      imagemUrl: true,
      duracaoMinutos: true,
      preco: true,
    },
  });

  return NextResponse.json({
    servicos: servicos.map((s) => ({
      ...s,
      preco: Number(s.preco),
    })),
  });
}
