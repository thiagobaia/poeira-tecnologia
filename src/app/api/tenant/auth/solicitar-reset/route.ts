import {
  enviarEmail,
  templateCodigoResetSenha,
} from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { lookupTenantAccount } from "@/lib/tenant-auth";
import { resolveDisplayNomeFromCookie } from "@/lib/unidade-scope";
import { esqueciSenhaSchema } from "@/lib/validations/auth";
import { NextResponse } from "next/server";

const TIPO_RESET = "RESET_SENHA";
const EXPIRACAO_MINUTOS = 15;

export async function POST(request: Request) {
  let body: { email?: string; tenantSlug?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: true });
  }

  const tenantSlug = body.tenantSlug?.trim();
  const parsed = esqueciSenhaSchema.safeParse({
    email: body.email?.trim().toLowerCase(),
  });

  if (!parsed.success || !tenantSlug) {
    return NextResponse.json({ ok: true });
  }

  const { email } = parsed.data;

  const result = await lookupTenantAccount(tenantSlug);
  const account = result?.account;

  if (!account) {
    return NextResponse.json({ ok: true });
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || user.accountId !== account.id) {
    return NextResponse.json({ ok: true });
  }

  const codigo = Math.floor(100000 + Math.random() * 900000).toString();
  const expiraEm = new Date(Date.now() + EXPIRACAO_MINUTOS * 60 * 1000);

  await prisma.emailVerificationCode.deleteMany({
    where: { email, tipo: TIPO_RESET },
  });

  await prisma.emailVerificationCode.create({
    data: {
      email,
      codigo,
      tipo: TIPO_RESET,
      expiraEm,
      usado: false,
      tentativas: 0,
    },
  });

  const nomeBarbearia = await resolveDisplayNomeFromCookie(
    account.id,
    account.nome,
  );

  try {
    await enviarEmail({
      para: email,
      assunto: `Código para redefinir sua senha — ${nomeBarbearia}`,
      html: templateCodigoResetSenha(codigo, nomeBarbearia),
    });
  } catch {
    // silencioso — não revelar falha ao cliente
  }

  return NextResponse.json({ ok: true });
}
