import { prisma } from "@/lib/prisma";
import { enviarEmail } from "@/lib/email";
import { NextResponse } from "next/server";

const TIPO_VERIFICACAO = "VERIFICACAO_EMAIL";

export async function POST(request: Request) {
  const { email } = await request.json();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "E-mail inválido" }, { status: 400 });
  }

  const emailNormalizado = email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: emailNormalizado } });
  if (existing) {
    return NextResponse.json({ error: "E-mail já cadastrado" }, { status: 409 });
  }

  const codigo = Math.floor(100000 + Math.random() * 900000).toString();
  const expiraEm = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.emailVerificationCode.upsert({
    where: {
      email_tipo: { email: emailNormalizado, tipo: TIPO_VERIFICACAO },
    },
    update: { codigo, expiraEm, usado: false, tentativas: 0, tokenReset: null },
    create: {
      email: emailNormalizado,
      codigo,
      tipo: TIPO_VERIFICACAO,
      expiraEm,
      usado: false,
    },
  });

  await enviarEmail({
    para: email,
    assunto: "Seu código de verificação — Poeira Tecnologia",
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#1F5C3F">Verificação de e-mail</h2>
        <p>Use o código abaixo para confirmar seu e-mail:</p>
        <div style="font-size:36px;font-weight:bold;letter-spacing:8px;text-align:center;padding:24px;background:#f4f4f4;border-radius:8px;margin:24px 0">
          ${codigo}
        </div>
        <p style="color:#666;font-size:14px">Este código expira em 10 minutos.</p>
      </div>
    `,
  });

  return NextResponse.json({ ok: true });
}
