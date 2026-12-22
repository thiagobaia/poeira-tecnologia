import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin";
import { auth } from "@/lib/auth";
import {
  marcarContaExcluida,
  prepararExclusaoConta,
  verificarBloqueioExclusao,
} from "@/lib/conta-exclusao";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session);
  if (bloqueioAdmin) return bloqueioAdmin;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const senha =
    typeof (body as { senha?: unknown }).senha === "string"
      ? (body as { senha: string }).senha
      : "";

  if (!senha) {
    return NextResponse.json(
      { error: "Digite sua senha para confirmar." },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      senha: true,
      email: true,
      accountId: true,
      excluido: true,
    },
  });

  if (!user || user.excluido) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  const senhaValida = await bcrypt.compare(senha, user.senha);
  if (!senhaValida) {
    return NextResponse.json({ error: "Senha incorreta." }, { status: 403 });
  }

  const accountId = user.accountId ?? session.user.accountId ?? null;

  if (accountId) {
    const account = await prisma.account.findUnique({
      where: { id: accountId },
      select: { excluida: true, email: true },
    });
    if (!account || account.excluida) {
      return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
    }
  }

  const bloqueio = await verificarBloqueioExclusao(accountId);
  if (bloqueio.bloqueado) {
    return NextResponse.json(
      { error: bloqueio.mensagem ?? "Aguarde o processamento do pagamento" },
      { status: 409 },
    );
  }

  await prepararExclusaoConta({
    accountId,
    email: user.email,
  });
  await marcarContaExcluida({
    userId: user.id,
    accountId,
  });

  return NextResponse.json({
    success: true,
    message: "Sua conta foi excluída. Você será redirecionado.",
  });
}
