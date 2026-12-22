import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";
import { NextResponse } from "next/server";

const TIPO_RESET = "RESET_SENHA";
const MAX_TENTATIVAS = 3;

export async function POST(request: Request) {
  let body: { email?: string; codigo?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({
      ok: false,
      erro: "Código inválido ou expirado",
    });
  }

  const email = body.email?.trim().toLowerCase();
  const codigo = body.codigo?.trim();

  if (!email || !codigo) {
    return NextResponse.json({
      ok: false,
      erro: "Código inválido ou expirado",
    });
  }

  const record = await prisma.emailVerificationCode.findUnique({
    where: {
      email_tipo: { email, tipo: TIPO_RESET },
    },
  });

  if (!record || record.usado || record.expiraEm < new Date()) {
    return NextResponse.json({
      ok: false,
      erro: "Código inválido ou expirado",
    });
  }

  if (record.codigo !== codigo) {
    const tentativas = record.tentativas + 1;

    if (tentativas >= MAX_TENTATIVAS) {
      await prisma.emailVerificationCode.delete({
        where: { id: record.id },
      });
    } else {
      await prisma.emailVerificationCode.update({
        where: { id: record.id },
        data: { tentativas },
      });
    }

    return NextResponse.json({
      ok: false,
      erro: "Código inválido ou expirado",
    });
  }

  const token = randomUUID();

  await prisma.emailVerificationCode.update({
    where: { id: record.id },
    data: { tokenReset: token },
  });

  return NextResponse.json({ ok: true, token });
}
