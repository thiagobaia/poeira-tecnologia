import { auth } from "@/lib/auth";
import { sincronizarStatusDominio } from "@/lib/dominio-proprio-server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const accountId = session.user.accountId;
  const dominioCustomId = new URL(request.url).searchParams
    .get("dominioCustomId")
    ?.trim();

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

    return NextResponse.json({
      temDominio: true,
      ...resultado,
    });
  } catch (error) {
    console.error("[dominio-proprio/status]:", error);
    return NextResponse.json(
      { error: "Erro ao verificar domínio. Tente novamente." },
      { status: 502 },
    );
  }
}
