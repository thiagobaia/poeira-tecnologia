import { AccountStatus } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { accountId, dias } = (await request.json()) as {
    accountId?: string;
    dias?: number;
  };

  if (!accountId || !dias || dias < 1) {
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

  const base =
    account.trialExpiraEm && account.trialExpiraEm > new Date()
      ? account.trialExpiraEm
      : new Date();

  const novaData = new Date(base);
  novaData.setDate(novaData.getDate() + dias);

  await prisma.account.update({
    where: { id: accountId },
    data: { trialExpiraEm: novaData, status: AccountStatus.TRIAL },
  });

  return NextResponse.json({ message: `Trial estendido por ${dias} dias!` });
}
