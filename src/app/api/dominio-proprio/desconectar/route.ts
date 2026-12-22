import { auth } from "@/lib/auth";
import { desconectarDominio } from "@/lib/dominio-proprio-server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function DELETE(request: Request) {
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

  if (!dominioCustomId) {
    return NextResponse.json({ error: "Informe o domínio." }, { status: 400 });
  }

  const registro = await prisma.dominioCustom.findFirst({
    where: { id: dominioCustomId, accountId },
    select: { id: true },
  });

  if (!registro) {
    return NextResponse.json({ error: "Domínio não encontrado." }, { status: 404 });
  }

  await desconectarDominio(dominioCustomId, "cliente");

  return NextResponse.json({ sucesso: true });
}
