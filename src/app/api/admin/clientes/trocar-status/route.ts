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

  const { accountId, status } = (await request.json()) as {
    accountId?: string;
    status?: AccountStatus;
  };

  if (!accountId || !status) {
    return NextResponse.json(
      { error: "Dados incompletos." },
      { status: 400 },
    );
  }

  if (!Object.values(AccountStatus).includes(status)) {
    return NextResponse.json({ error: "Status inválido." }, { status: 400 });
  }

  await prisma.account.update({ where: { id: accountId }, data: { status } });
  return NextResponse.json({ message: "Status atualizado!" });
}
