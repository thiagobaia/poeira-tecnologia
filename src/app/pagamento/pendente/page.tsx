import { PagamentoConfirmacaoClient } from "@/components/checkout/pagamento-confirmacao-client"
import { auth } from "@/lib/auth"
import { reconciliarVigenteDaContaSeStale } from "@/lib/reconcile-preapproval"

export const dynamic = "force-dynamic"

/**
 * Pós-checkout: tenta reconcile on-demand da vigente (authorized/pending stale)
 * ANTES de hidratar o client que faz poll em /api/checkout/status.
 */
export default async function PagamentoPendentePage() {
  const session = await auth()
  if (session?.user?.accountId) {
    await reconciliarVigenteDaContaSeStale(session.user.accountId)
  }

  return (
    <div className="checkout-page flex min-h-screen flex-col items-center justify-center px-4 py-12 sm:px-6">
      <PagamentoConfirmacaoClient />
    </div>
  )
}
