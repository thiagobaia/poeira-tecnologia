import { AfiliadoStatus } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { afiliadoId, status } = (await request.json()) as {
    afiliadoId?: string;
    status?: AfiliadoStatus;
  };

  if (!afiliadoId || !status) {
    return NextResponse.json(
      { error: "Dados incompletos." },
      { status: 400 },
    );
  }

  if (status !== "ATIVO" && status !== "BLOQUEADO") {
    return NextResponse.json({ error: "Status inválido." }, { status: 400 });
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
    data: { status },
  });

  return NextResponse.json({
    message:
      status === "BLOQUEADO"
        ? "Afiliado bloqueado."
        : "Afiliado desbloqueado.",
  });
}
