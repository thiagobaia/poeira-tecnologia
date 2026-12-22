import { auth } from "@/lib/auth";
import { getPainelClima } from "@/lib/painel-clima";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const revalidate = 10800; // 3h

export async function GET() {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const account = await prisma.account.findUnique({
    where: { id: session.user.accountId },
    select: {
      cidade: true,
      estado: true,
      logradouro: true,
      bairro: true,
      cep: true,
    },
  });

  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 });
  }

  const cidade = account.cidade?.trim() || null;
  const estado = account.estado?.trim() || null;
  const cep = account.cep?.trim() || null;
  const temCidadeEstado = Boolean(cidade && estado);
  const temCep = Boolean(cep && cep.replace(/\D/g, "").length === 8);

  if (!temCidadeEstado && !temCep) {
    return NextResponse.json(
      { kind: "unconfigured" } as const,
      {
        headers: {
          "Cache-Control": "private, max-age=300",
        },
      },
    );
  }

  const clima = await getPainelClima({
    cidade,
    estado,
    logradouro: account.logradouro,
    bairro: account.bairro,
    cep,
  });

  return NextResponse.json(clima, {
    headers: {
      "Cache-Control":
        clima.kind === "loaded"
          ? "private, max-age=10800, stale-while-revalidate=3600"
          : "private, max-age=60",
    },
  });
}
