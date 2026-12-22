import { requireAfiliadoApi } from "@/lib/afiliado-api";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const materiais = await prisma.afiliadoMaterial.findMany({
    where: { ativo: true },
    orderBy: [{ ordem: "asc" }, { criadoEm: "desc" }],
    select: {
      id: true,
      titulo: true,
      descricao: true,
      tipo: true,
      texto: true,
      url: true,
    },
  });

  return NextResponse.json({ materiais });
}
