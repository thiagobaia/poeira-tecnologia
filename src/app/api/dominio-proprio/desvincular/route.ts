import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const accountId = session.user.accountId;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const dominioCustomId =
    typeof (body as { dominioCustomId?: unknown }).dominioCustomId === "string"
      ? (body as { dominioCustomId: string }).dominioCustomId
      : "";
  const unidadeId =
    typeof (body as { unidadeId?: unknown }).unidadeId === "string"
      ? (body as { unidadeId: string }).unidadeId
      : "";

  if (!dominioCustomId || !unidadeId) {
    return NextResponse.json(
      { error: "Informe o domínio e a unidade." },
      { status: 400 },
    );
  }

  const vinculo = await prisma.dominioUnidade.findFirst({
    where: {
      dominioCustomId,
      unidadeId,
      dominioCustom: { accountId },
    },
    select: { id: true },
  });

  if (!vinculo) {
    return NextResponse.json(
      { error: "Vínculo não encontrado." },
      { status: 404 },
    );
  }

  await prisma.dominioUnidade.delete({
    where: { id: vinculo.id },
  });

  return NextResponse.json({ sucesso: true });
}
