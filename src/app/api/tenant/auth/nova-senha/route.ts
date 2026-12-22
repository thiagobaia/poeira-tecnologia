import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

const TIPO_RESET = "RESET_SENHA";

export async function POST(request: Request) {
  let body: { token?: string; novaSenha?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, erro: "Dados inválidos." },
      { status: 400 },
    );
  }

  const token = body.token?.trim();
  const novaSenha = body.novaSenha ?? "";

  if (!token || novaSenha.length < 8) {
    return NextResponse.json(
      { ok: false, erro: "A senha deve ter no mínimo 8 caracteres." },
      { status: 400 },
    );
  }

  const record = await prisma.emailVerificationCode.findFirst({
    where: {
      tokenReset: token,
      tipo: TIPO_RESET,
      usado: false,
    },
  });

  if (!record || record.expiraEm < new Date()) {
    return NextResponse.json(
      { ok: false, erro: "Token inválido ou expirado." },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: record.email },
  });

  if (!user) {
    return NextResponse.json(
      { ok: false, erro: "Token inválido ou expirado." },
      { status: 400 },
    );
  }

  const senhaHash = await bcrypt.hash(novaSenha, 12);

  await prisma.user.update({
    where: { id: user.id },
    data: { senha: senhaHash },
  });

  await prisma.emailVerificationCode.delete({
    where: { id: record.id },
  });

  return NextResponse.json({ ok: true });
}
