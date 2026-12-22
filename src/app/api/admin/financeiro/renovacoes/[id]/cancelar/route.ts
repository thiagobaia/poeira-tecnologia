import { requireSuperAdminAction } from "@/lib/auth-guards";
import { cancelarAssinaturaDashboard } from "@/lib/cancelar-assinatura";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { id } = await context.params;
  const sub = await prisma.subscription.findUnique({
    where: { id },
    select: { accountId: true },
  });
  if (!sub) {
    return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
  }

  const resultado = await cancelarAssinaturaDashboard(sub.accountId);
  if (!resultado.ok) {
    return NextResponse.json({ error: resultado.error }, { status: resultado.status });
  }

  return NextResponse.json({
    message: "Assinatura cancelada.",
    acessoAte: resultado.acessoAte,
  });
}
