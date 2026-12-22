import { prisma } from "@/lib/prisma";
import { requireAfiliadoApi } from "@/lib/afiliado-api";
import { NextResponse } from "next/server";

export async function GET() {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const indicacoes = await prisma.account.findMany({
    where: { afiliadoIndicadorId: ctx.afiliado.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      nome: true,
      nicho: true,
      status: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ indicacoes });
}
