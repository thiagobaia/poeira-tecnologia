import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { saqueId, motivo } = (await request.json()) as {
    saqueId?: string;
    motivo?: string;
  };

  if (!saqueId || !motivo?.trim()) {
    return NextResponse.json(
      { error: "Informe o motivo da rejeição." },
      { status: 400 },
    );
  }

  const saque = await prisma.saque.findUnique({ where: { id: saqueId } });
  if (!saque) {
    return NextResponse.json({ error: "Saque não encontrado." }, { status: 404 });
  }

  if (saque.status !== "SOLICITADO") {
    return NextResponse.json(
      { error: "Este saque não está pendente." },
      { status: 400 },
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.saque.update({
      where: { id: saqueId },
      data: { status: "REJEITADO", observacao: motivo.trim() },
    });

    await tx.afiliado.update({
      where: { id: saque.afiliadoId },
      data: {
        totalComissaoDisponivel: {
          increment: saque.valorSolicitado,
        },
      },
    });
  });

  return NextResponse.json({
    message: "Saque rejeitado e saldo devolvido ao afiliado.",
  });
}
