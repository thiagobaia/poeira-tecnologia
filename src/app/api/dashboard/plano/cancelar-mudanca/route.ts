import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { SubscriptionStatus } from "@/generated/prisma/client"
import { auth } from "@/lib/auth"
import { cancelarDowngradeAgendado } from "@/lib/mudanca-plano-server"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

/**
 * Cancela downgrade agendado (limpa proximoPlanoId + reverte PUT preapproval).
 */
export async function POST() {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const accountId = session.user.accountId
  const sub = await prisma.subscription.findFirst({
    where: {
      accountId,
      status: SubscriptionStatus.ATIVA,
      proximoPlanoId: { not: null },
    },
    orderBy: { criadaEm: "desc" },
    select: { id: true },
  })

  if (!sub) {
    return NextResponse.json(
      { error: "Não há mudança agendada." },
      { status: 400 },
    )
  }

  const result = await cancelarDowngradeAgendado({
    accountId,
    subscriptionId: sub.id,
  })
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 502 })
  }

  return NextResponse.json({
    ok: true,
    message: "Mudança de plano cancelada. Você permanece no plano atual.",
  })
}
