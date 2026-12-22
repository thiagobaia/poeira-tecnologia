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

  const [profissionais, servicos, avaliacaoAgg] = await Promise.all([
    prisma.profissional.findMany({
      where: { ...tenant.scopeWhere, ativo: true },
      orderBy: { nome: "asc" },
      select: {
        id: true,
        nome: true,
        foto: true,
        especialidade: true,
      },
    }),
    prisma.servico.findMany({
      where: { ...tenant.scopeWhere, ativo: true },
      select: { id: true },
    }),
    prisma.avaliacao.aggregate({
      where: { ...tenant.scopeWhere, visivel: true },
      _avg: { nota: true },
      _count: { _all: true },
    }),
  ]);

  const servicoIds = servicos.map((s) => s.id);
  const notaMedia = avaliacaoAgg._avg.nota;
  const totalAvaliacoes = avaliacaoAgg._count._all;

  return NextResponse.json({
    profissionais: profissionais.map((pro) => ({
      ...pro,
      servicoIds,
      notaMedia: notaMedia != null ? Number(notaMedia) : null,
      totalAvaliacoes,
    })),
  });
}
