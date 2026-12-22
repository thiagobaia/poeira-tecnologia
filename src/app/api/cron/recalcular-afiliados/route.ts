import { recalcularNivelAfiliado } from "@/lib/afiliado-comissao";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("secret") !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const afiliados = await prisma.afiliado.findMany({
    where: { status: "ATIVO" },
    select: { id: true },
  });

  let atualizados = 0;
  for (const afiliado of afiliados) {
    await recalcularNivelAfiliado(afiliado.id);
    atualizados++;
  }

  return NextResponse.json({ atualizados, timestamp: new Date().toISOString() });
}
