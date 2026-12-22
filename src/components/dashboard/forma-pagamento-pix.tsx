"use client"

import { PremiumPageCard } from "@/components/ui/premium-card"
import { QrCode } from "lucide-react"

type FormaPagamentoPixProps = {
  metodo: "PIX" | "BOLETO"
  proximaCobranca: string | null
  /** Opcional: link/ação para trocar para cartão (upgrade de método). */
  onTrocarParaCartao?: () => void
  mostrarTrocarParaCartao?: boolean
  trocaMetodoAgendadaPara?: "CARTAO" | "PIX" | "BOLETO" | null
  onCancelarTrocaMetodo?: () => void
}

function formatarData(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

export function FormaPagamentoPix({
  metodo,
  proximaCobranca,
  onTrocarParaCartao,
  mostrarTrocarParaCartao = false,
  trocaMetodoAgendadaPara = null,
  onCancelarTrocaMetodo,
}: FormaPagamentoPixProps) {
  const rotulo = metodo === "BOLETO" ? "Boleto" : "Pix"
  const proxima = formatarData(proximaCobranca)
  const trocaParaCartao = trocaMetodoAgendadaPara === "CARTAO"

  return (
    <PremiumPageCard context="servicos" id="forma-pagamento">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-base font-semibold text-[var(--ink)]">
            Forma de pagamento
          </p>
          <p className="mt-1 text-base text-[var(--slate)]">
            {trocaParaCartao
              ? proxima
                ? `Renovação manual via ${rotulo} até ${proxima}.`
                : `Renovação manual via ${rotulo} até a próxima cobrança.`
              : proxima
                ? `Renovação manual — a próxima cobrança em ${proxima} será via ${rotulo}.`
                : `Renovação manual — a próxima cobrança será via ${rotulo}.`}
          </p>
        </div>
        {trocaParaCartao ? null : (
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[15px] font-semibold"
            style={{
              background:
                "color-mix(in srgb, var(--luz-servico) 10%, transparent)",
              color: "var(--luz-servico)",
            }}
          >
            {rotulo}
          </span>
        )}
      </div>

      {trocaParaCartao ? (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--signal)_6%,var(--card))] px-4 py-3 text-base leading-relaxed text-[var(--ink)]"
        >
          <p className="font-medium text-[var(--ink)]">
            {proxima
              ? `Na próxima cobrança (${proxima}), o pagamento será via cartão. Enquanto isso, seu plano segue ativo.`
              : "Na próxima cobrança, o pagamento será via cartão. Enquanto isso, seu plano segue ativo."}
          </p>
          {onCancelarTrocaMetodo ? (
            <button
              type="button"
              onClick={onCancelarTrocaMetodo}
              className="mt-2 text-base font-semibold text-[var(--signal)] underline-offset-2 hover:underline"
            >
              Cancelar troca
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 rounded-2xl border border-border bg-background p-5">
        <div className="flex items-start gap-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
            style={{
              background:
                "color-mix(in srgb, var(--luz-servico) 10%, transparent)",
            }}
          >
            <QrCode
              className="h-6 w-6"
              style={{ color: "var(--luz-servico)" }}
              aria-hidden
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold text-[var(--ink)]">{rotulo}</p>
            <p className="mt-1 text-base text-[var(--slate)]">
              Pagamento avulso a cada ciclo — sem cobrança automática.
            </p>
          </div>
        </div>

        {mostrarTrocarParaCartao && onTrocarParaCartao ? (
          <button
            type="button"
            onClick={onTrocarParaCartao}
            className="mt-4 inline-flex items-center justify-center rounded-[var(--radius)] border border-[var(--line)] px-5 py-3 text-base font-semibold text-[var(--slate)] transition-colors hover:border-[var(--luz-servico)] hover:text-[var(--ink)]"
          >
            Trocar para cartão de crédito
          </button>
        ) : null}
      </div>
    </PremiumPageCard>
  )
}
