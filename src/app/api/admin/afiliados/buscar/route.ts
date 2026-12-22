import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const PAGE_SIZE = 20;

export async function GET(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const page = Math.max(1, Number(searchParams.get("page") ?? "1"));
  const skip = (page - 1) * PAGE_SIZE;

  if (q.length < 2) {
    return NextResponse.json({ afiliados: [], total: 0, page, pageSize: PAGE_SIZE });
  }

  const where = {
    OR: [
      { nome: { contains: q, mode: "insensitive" as const } },
      { email: { contains: q, mode: "insensitive" as const } },
      { codigoIndicacao: { contains: q, mode: "insensitive" as const } },
    ],
  };

  const [total, afiliados] = await Promise.all([
    prisma.afiliado.count({ where }),
    prisma.afiliado.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: PAGE_SIZE,
      select: {
        id: true,
        nome: true,
        email: true,
        telefone: true,
        codigoIndicacao: true,
        nivel: true,
        status: true,
        totalCadastros: true,
        totalClientesAtivos: true,
        totalComissaoDisponivel: true,
        totalComissaoPaga: true,
        totalComissaoPendente: true,
        createdAt: true,
      },
    }),
  ]);

  return NextResponse.json({
    afiliados: afiliados.map((a) => ({
      ...a,
      totalComissaoDisponivel: a.totalComissaoDisponivel.toString(),
      totalComissaoPaga: a.totalComissaoPaga.toString(),
      totalComissaoPendente: a.totalComissaoPendente.toString(),
      createdAt: a.createdAt.toISOString(),
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
  });
}
