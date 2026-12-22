import { auth } from "@/lib/auth";
import { sincronizarStatusDominio } from "@/lib/dominio-proprio-server";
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

  if (!dominioCustomId) {
    return NextResponse.json({ error: "Informe o domínio." }, { status: 400 });
  }

  const pertence = await prisma.dominioCustom.findFirst({
    where: { id: dominioCustomId, accountId },
    select: { id: true },
  });

  if (!pertence) {
    return NextResponse.json({ error: "Domínio não encontrado." }, { status: 404 });
  }

  try {
    const resultado = await sincronizarStatusDominio(dominioCustomId, {
      origem: "cliente",
      respeitarForcado: false,
    });
    if (!resultado) {
      return NextResponse.json({ error: "Domínio não encontrado." }, { status: 404 });
    }
    if (resultado.rateLimited) {
      return NextResponse.json(
        {
          error: "Aguarde alguns segundos antes de verificar de novo.",
          ...resultado,
        },
        { status: 429 },
      );
    }
    return NextResponse.json({ sucesso: true, ...resultado });
  } catch (error) {
    console.error("[dominio-proprio/verificar]:", error);
    return NextResponse.json(
      { error: "Erro ao verificar DNS. Tente novamente." },
      { status: 502 },
    );
  }
}
