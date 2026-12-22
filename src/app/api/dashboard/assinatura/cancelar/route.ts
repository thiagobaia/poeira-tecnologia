import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { auth } from "@/lib/auth"
import { cancelarAssinaturaDashboard } from "@/lib/cancelar-assinatura"
import { NextResponse } from "next/server"

/**
 * Cancela a assinatura ativa: primeiro o(s) PreApproval(s) no MP, depois o banco.
 * Se o MP falhar, NÃO marca como cancelado (evita cobrança indevida).
 */
export async function POST() {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const result = await cancelarAssinaturaDashboard(session.user.accountId)
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  console.log("[dashboard/cancelar] Assinatura cancelada no banco", {
    accountId: session.user.accountId,
    subscriptionId: result.subscriptionId,
    accountStatus: result.accountStatus,
    acessoAte: result.acessoAte,
  })

  return NextResponse.json({
    ok: true,
    acessoAte: result.acessoAte,
    accountStatus: result.accountStatus,
  })
}
