import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { auth } from "@/lib/auth"
import { executarTrocaMetodoDashboard } from "@/lib/troca-metodo-dashboard"
import { NextResponse } from "next/server"

/**
 * Troca método de pagamento no Meu Plano (agendada — não efetiva agora).
 *
 * - para=pix (ATIVO cartão): agenda trocaMetodoAgendadaPara=PIX.
 *   Mantém ATIVA + PreApproval + accredited até a renovação.
 * - para=cartao (ATIVO pix): salva cartão + PreApproval com start_date na
 *   renovação; mantém metodoPagamento=PIX até efetivar.
 * - acao=cancelar: limpa o agendamento (e PA futuro se PIX→CARTAO).
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const body = (await request.json().catch(() => ({}))) as {
    para?: string
    acao?: string
    formData?: Record<string, unknown>
    deviceSessionId?: string
  }

  const result = await executarTrocaMetodoDashboard(
    session.user.accountId,
    body,
  )
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  return NextResponse.json(result)
}
