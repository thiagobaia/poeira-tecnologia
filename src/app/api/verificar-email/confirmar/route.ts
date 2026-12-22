import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const TIPO_VERIFICACAO = "VERIFICACAO_EMAIL";

export async function POST(request: Request) {
  const { email, codigo } = await request.json();

  const record = await prisma.emailVerificationCode.findUnique({
    where: {
      email_tipo: { email: email.toLowerCase(), tipo: TIPO_VERIFICACAO },
    },
  });

  if (!record || record.usado || record.expiraEm < new Date()) {
    return NextResponse.json({ error: "Código inválido ou expirado" }, { status: 400 });
  }

  if (record.codigo !== codigo) {
    const tentativas = record.tentativas + 1;
    await prisma.emailVerificationCode.update({
      where: {
        email_tipo: { email: email.toLowerCase(), tipo: TIPO_VERIFICACAO },
      },
      data:
        tentativas >= 5
          ? { tentativas, usado: true }
          : { tentativas },
    });
    return NextResponse.json({ error: "Código incorreto" }, { status: 400 });
  }

  await prisma.emailVerificationCode.update({
    where: {
      email_tipo: { email: email.toLowerCase(), tipo: TIPO_VERIFICACAO },
    },
    data: { usado: true },
  });

  return NextResponse.json({ ok: true });
}
