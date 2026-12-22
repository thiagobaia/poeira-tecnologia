import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { auth } from "@/lib/auth"
import { abandonarTentativaPixParaTrocaMetodo } from "@/lib/payment-attempt/abandonar-para-troca"
import { NextResponse } from "next/server"

/**
 * Encerra a PaymentAttempt Pix aberta para o cliente trocar para cartão.
 * Mantém a Subscription; marca a attempt como CANCELADO (histórico intacto).
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  let body: { subscriptionId?: string; attemptId?: string } = {}
  try {
    body = (await request.json()) as typeof body
  } catch {
    /* body opcional */
  }

  try {
    const result = await abandonarTentativaPixParaTrocaMetodo({
      accountId: session.user.accountId,
      subscriptionId: body.subscriptionId ?? null,
      attemptId: body.attemptId ?? null,
    })

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, code: result.code },
        { status: 409 },
      )
    }

    if (result.outcome === "ativado") {
      return NextResponse.json({
        ativado: true,
        confirmado: true,
        subscriptionId: result.subscriptionId,
        attemptId: result.attemptId,
        paymentId: result.paymentId,
      })
    }

    return NextResponse.json({
      abandonado: true,
      subscriptionId: result.subscriptionId || null,
      attemptId: result.attemptId || null,
    })
  } catch (err) {
    console.error("[checkout] Erro ao abandonar Pix para troca:", err)
    return NextResponse.json(
      { error: "Não foi possível cancelar o Pix. Tente novamente." },
      { status: 500 },
    )
  }
}
