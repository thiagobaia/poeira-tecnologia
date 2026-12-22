import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  await requireSuperAdminAction();

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();

  if (!q || q.length < 2) {
    return NextResponse.json({ resultados: [] });
  }

  const [contas, profissionais, planos] = await Promise.all([
    prisma.account.findMany({
      where: {
        OR: [
          { nome: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          {
            subdominios: {
              some: { slug: { contains: q, mode: "insensitive" } },
            },
          },
        ],
      },
      select: { id: true, nome: true, email: true, status: true, nicho: true },
      take: 5,
    }),
    prisma.profissionalPlataforma.findMany({
      where: {
        OR: [
          { nome: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
        ],
      },
      select: { id: true, nome: true, email: true, cargo: true },
      take: 3,
    }),
    prisma.plan.findMany({
      where: { nome: { contains: q, mode: "insensitive" } },
      select: { id: true, nome: true, preco: true, ativo: true },
      take: 3,
    }),
  ]);

  const resultados = [
    ...contas.map((c) => ({
      tipo: "cliente" as const,
      id: c.id,
      titulo: c.nome,
      subtitulo: c.email,
      badge: c.status,
      href: `/admin/contas`,
      icone: "👥",
    })),
    ...profissionais.map((p) => ({
      tipo: "profissional" as const,
      id: p.id,
      titulo: p.nome,
      subtitulo: p.email,
      badge: p.cargo,
      href: `/admin/profissionais`,
      icone: "🧑‍💼",
    })),
    ...planos.map((p) => ({
      tipo: "plano" as const,
      id: p.id,
      titulo: p.nome,
      subtitulo: `R$ ${Number(p.preco).toFixed(2).replace(".", ",")}`,
      badge: p.ativo ? "Ativo" : "Inativo",
      href: `/admin/planos`,
      icone: "📋",
    })),
  ];

  return NextResponse.json({ resultados });
}
