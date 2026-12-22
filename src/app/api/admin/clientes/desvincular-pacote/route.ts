import { requireSuperAdminAction } from "@/lib/auth-guards";
import { valorMensalConta } from "@/lib/conta-valor";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { accountId, pacoteId } = (await request.json()) as {
    accountId?: string;
    pacoteId?: string;
  };

  if (!accountId || !pacoteId) {
    return NextResponse.json(
      { error: "Dados incompletos." },
      { status: 400 },
    );
  }

  const vinculo = await prisma.accountPacote.findUnique({
    where: {
      accountId_pacoteId: { accountId, pacoteId },
    },
    include: { pacote: true },
  });

  if (!vinculo) {
    return NextResponse.json(
      { error: "Vínculo não encontrado." },
      { status: 404 },
    );
  }

  await prisma.accountPacote.update({
    where: { id: vinculo.id },
    data: { ativo: false, suspensoPorPlano: false },
  });

  const valorMensal = await valorMensalConta(accountId);

  return NextResponse.json({
    message: `Pacote "${vinculo.pacote.nome}" desvinculado.`,
    valorMensal,
  });
}
