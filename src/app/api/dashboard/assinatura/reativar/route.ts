import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { auth } from "@/lib/auth"
import { reativarAssinaturaCanceladaComAcesso } from "@/lib/reativar-assinatura"
import { NextResponse } from "next/server"

/**
 * Reativa plano CANCELADO_COM_ACESSO: Subscription volta a ATIVA e
 * recria PreApproval quando método é cartão.
 */
export async function POST() {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const result = await reativarAssinaturaCanceladaComAcesso(
    session.user.accountId,
  )
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  return NextResponse.json({
    ok: true,
    subscriptionId: result.subscriptionId,
    preapprovalId: result.preapprovalId,
    message: "Plano reativado. Sua assinatura está ativa novamente.",
  })
}
