import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { SubscriptionStatus } from "@/generated/prisma/client"
import { auth } from "@/lib/auth"
import { resolverEstadoContaCanonico } from "@/lib/estado-conta-canonico-server"
import {
  formatarDataCurtaBr,
  mensagemDowngradeAgendado,
  podeMudarPlano,
} from "@/lib/mudanca-plano"
import { agendarDowngrade } from "@/lib/mudanca-plano-server"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

/**
 * Agenda downgrade para a renovação.
 * Body: { planId }
 *
 * Cartão: grava proximoPlanoId + PUT preapproval só com o novo valor
 * (recorrência permanece ativa). Pix/boleto: só grava proximoPlanoId.
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const accountId = session.user.accountId
  const body = (await request.json().catch(() => ({}))) as { planId?: string }
  const planId = body.planId?.trim()
  if (!planId) {
    return NextResponse.json({ error: "Plano não informado." }, { status: 400 })
  }

  const resolvido = await resolverEstadoContaCanonico(accountId)
  if (!resolvido || !podeMudarPlano(resolvido.estado.estado)) {
    return NextResponse.json(
      { error: "Só é possível fazer downgrade com assinatura ativa." },
      { status: 403 },
    )
  }

  const sub = await prisma.subscription.findFirst({
    where: { accountId, status: SubscriptionStatus.ATIVA },
    orderBy: { criadaEm: "desc" },
    select: {
      id: true,
      renovaEm: true,
      proximaCobranca: true,
      plan: { select: { nome: true } },
    },
  })
  if (!sub) {
    return NextResponse.json(
      { error: "Assinatura ativa não encontrada." },
      { status: 400 },
    )
  }

  const planoNovo = await prisma.plan.findUnique({
    where: { id: planId },
    select: { nome: true },
  })

  const result = await agendarDowngrade({
    accountId,
    subscriptionId: sub.id,
    planoNovoId: planId,
  })
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 })
  }

  const vigenciaEm = sub.renovaEm ?? sub.proximaCobranca
  const vigenciaEmFmt = formatarDataCurtaBr(vigenciaEm)

  return NextResponse.json({
    ok: true,
    vigenciaEm: vigenciaEm?.toISOString() ?? null,
    vigenciaEmFmt,
    mensagem: mensagemDowngradeAgendado({
      planoAtualNome: sub.plan.nome,
      planoNovoNome: planoNovo?.nome ?? "novo plano",
      vigenciaEm,
    }),
    message: `Mudança agendada para ${vigenciaEmFmt}`,
  })
}
