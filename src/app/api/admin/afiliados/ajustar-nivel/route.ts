import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { afiliadoId, nivel } = (await request.json()) as {
    afiliadoId?: string;
    nivel?: number;
  };

  if (!afiliadoId || nivel === undefined) {
    return NextResponse.json(
      { error: "Dados incompletos." },
      { status: 400 },
    );
  }

  const nivelConfig = await prisma.nivelComissao.findUnique({
    where: { nivel },
  });
  if (!nivelConfig) {
    return NextResponse.json({ error: "Nível inválido." }, { status: 400 });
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

  await prisma.afiliado.update({
    where: { id: afiliadoId },
    data: { nivel },
  });

  return NextResponse.json({
    message: `Nível ajustado para ${nivelConfig.nome}.`,
  });
}
