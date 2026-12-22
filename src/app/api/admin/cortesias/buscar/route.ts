import { SubscriptionStatus } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ resultados: [] });
  }

  const contas = await prisma.account.findMany({
    where: {
      OR: [
        { nome: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { telefone: { contains: q, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      nome: true,
      email: true,
      telefone: true,
      status: true,
      subscriptions: {
        where: { status: SubscriptionStatus.ATIVA },
        orderBy: { criadaEm: "desc" },
        take: 1,
        select: {
          id: true,
          proximaCobranca: true,
          renovaEm: true,
          cortesiaAte: true,
          plan: { select: { id: true, nome: true } },
        },
      },
    },
    take: 8,
    orderBy: { nome: "asc" },
  });

  return NextResponse.json({
    resultados: contas.map((c) => {
      const sub = c.subscriptions[0] ?? null;
      return {
        accountId: c.id,
        nome: c.nome,
        email: c.email,
        telefone: c.telefone,
        status: c.status,
        subscriptionId: sub?.id ?? null,
        planId: sub?.plan.id ?? null,
        planoNome: sub?.plan.nome ?? null,
        proximaCobranca:
          sub?.proximaCobranca?.toISOString() ??
          sub?.renovaEm?.toISOString() ??
          null,
        cortesiaAte: sub?.cortesiaAte?.toISOString() ?? null,
      };
    }),
  });
}
