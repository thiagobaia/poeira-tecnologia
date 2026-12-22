import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { auth } from "@/lib/auth"
import { atualizarCartaoDashboard } from "@/lib/atualizar-cartao-dashboard"
import { NextResponse } from "next/server"

/**
 * Troca/cadastra cartão SEM cobrar.
 * CANCELADO_COM_ACESSO: cadastrar cartão reativa a Subscription.
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const body = await request.json()
  const formData = body?.formData as Record<string, unknown> | undefined
  const cardTokenId = formData?.token as string | undefined
  const deviceSessionId =
    typeof body?.deviceSessionId === "string" ? body.deviceSessionId : undefined

  if (!cardTokenId) {
    return NextResponse.json(
      { error: "Dados do cartão incompletos." },
      { status: 400 },
    )
  }

  const result = await atualizarCartaoDashboard({
    accountId: session.user.accountId,
    cardTokenId,
    deviceSessionId,
  })

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status },
    )
  }

  return NextResponse.json({
    ok: true,
    reativado: result.reativado,
    cardLastFour: result.cardLastFour,
    cardBrand: result.cardBrand,
    preapprovalId: result.preapprovalId,
  })
}
