import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { auth } from "@/lib/auth"
import { reconciliarAssinaturaManual } from "@/lib/reconciliar-assinatura-manual"
import { NextResponse } from "next/server"

/**
 * Reconciliação manual sob demanda — GET no MP + aplica resultado real.
 * Não ativa por conta própria: só ATIVO com accredited (mesmas regras do claim).
 */
export async function POST() {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const resultado = await reconciliarAssinaturaManual(session.user.accountId)

  if (!resultado.ok) {
    const status = resultado.retryAfterMs != null ? 429 : 400
    return NextResponse.json(
      {
        error: resultado.error,
        retryAfterMs: resultado.retryAfterMs,
        snapshot: resultado.snapshot ?? null,
      },
      {
        status,
        headers:
          resultado.retryAfterMs != null
            ? {
                "Retry-After": String(
                  Math.ceil(resultado.retryAfterMs / 1000),
                ),
              }
            : undefined,
      },
    )
  }

  return NextResponse.json({
    ok: true,
    outcome: resultado.outcome,
    snapshot: resultado.snapshot,
  })
}
