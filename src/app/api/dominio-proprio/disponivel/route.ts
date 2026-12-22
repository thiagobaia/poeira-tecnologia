import { auth } from "@/lib/auth";
import { normalizarDominio, validarDominio } from "@/lib/dominio-proprio";
import { prisma } from "@/lib/prisma";
import { DominioStatus } from "@/generated/prisma/client";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const dominio = normalizarDominio(
    new URL(request.url).searchParams.get("dominio") ?? "",
  );
  const erro = validarDominio(dominio);
  if (erro) {
    return NextResponse.json({ ok: false, error: erro });
  }

  const existente = await prisma.dominioCustom.findFirst({
    where: { dominio },
    select: { accountId: true, dominioStatus: true },
  });

  if (
    existente &&
    existente.accountId !== session.user.accountId &&
    existente.dominioStatus !== DominioStatus.DESCONECTADO
  ) {
    return NextResponse.json({
      ok: false,
      error: "Este domínio já está em uso por outra conta.",
    });
  }

  if (
    existente &&
    existente.accountId === session.user.accountId &&
    existente.dominioStatus !== DominioStatus.DESCONECTADO
  ) {
    return NextResponse.json({
      ok: false,
      error: "Este domínio já está conectado à sua conta.",
    });
  }

  return NextResponse.json({ ok: true });
}
