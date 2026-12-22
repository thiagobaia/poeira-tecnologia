import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { accountId } = (await request.json()) as { accountId?: string };

  if (!accountId) {
    return NextResponse.json(
      { error: "Dados incompletos." },
      { status: 400 },
    );
  }

  const account = await prisma.account.findUnique({ where: { id: accountId } });
  if (!account) {
    return NextResponse.json(
      { error: "Conta não encontrada." },
      { status: 404 },
    );
  }

  await prisma.account.delete({ where: { id: accountId } });
  return NextResponse.json({ message: "Conta excluída permanentemente." });
}
