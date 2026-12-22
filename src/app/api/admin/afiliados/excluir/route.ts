import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { afiliadoId } = (await request.json()) as { afiliadoId?: string };

  if (!afiliadoId) {
    return NextResponse.json(
      { error: "Dados incompletos." },
      { status: 400 },
    );
  }

  const afiliado = await prisma.afiliado.findUnique({
    where: { id: afiliadoId },
  });
  if (!afiliado) {
    return NextResponse.json(
      { error: "Afiliado não encontrado." },
      { status: 404 },
    );
  }

  await prisma.afiliado.delete({ where: { id: afiliadoId } });
  return NextResponse.json({ message: "Afiliado excluído permanentemente." });
}
