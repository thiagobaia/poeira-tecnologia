"use client"

import type { ProcessoAbertoInfo } from "@/lib/processo-financeiro/estado-aberto"
import { useState } from "react"
import { toast } from "sonner"

type ProcessoFinanceiroAbertoPanelProps = {
  processo: ProcessoAbertoInfo
  onAguardar?: () => void
  onCancelado?: () => void
  onAtivado?: () => void
  onAtualizado?: (processo: ProcessoAbertoInfo) => void
  onLiberado?: () => void
}

/**
 * Painel exibido no lugar do 409 seco: estado real + ações disponíveis.
 */
export function ProcessoFinanceiroAbertoPanel({
  processo,
  onAguardar,
  onCancelado,
  onAtivado,
  onAtualizado,
  onLiberado,
}: ProcessoFinanceiroAbertoPanelProps) {
  const [cancelando, setCancelando] = useState(false)
  const [atualizando, setAtualizando] = useState(false)
  const podeCancelar = processo.acoes.includes("cancelar_tentativa")
  const podeAguardar = processo.acoes.includes("aguardar")
  const podeAtualizar = processo.acoes.includes("atualizar")

  async function atualizarTentativa() {
    if (atualizando) return
    setAtualizando(true)
    try {
      const res = await fetch("/api/checkout/atualizar-tentativa", {
        method: "POST",
      })
      const data = (await res.json()) as {
        error?: string
        ativado?: boolean
        confirmado?: boolean
        liberado?: boolean
        emAndamento?: boolean
        processo?: ProcessoAbertoInfo
      }

      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível atualizar o status.")
        return
      }

      if (data.ativado || data.confirmado) {
        toast.success(
          data.processo?.mensagem ??
            "Pagamento confirmado. Sua assinatura está sendo ativada.",
        )
        onAtivado?.()
        return
      }

      if (data.liberado) {
        toast.message(
          data.processo?.mensagem ??
            "A tentativa anterior foi encerrada. Você já pode iniciar um novo pagamento.",
        )
        onLiberado?.()
        return
      }

      if (data.processo) {
        onAtualizado?.(data.processo)
        toast.message(data.processo.mensagem)
      } else {
        toast.message("Status atualizado. O pagamento ainda está em andamento.")
      }
    } catch {
      toast.error("Erro ao atualizar o status.")
    } finally {
      setAtualizando(false)
    }
  }

  async function cancelarTentativa() {
    if (cancelando) return
    setCancelando(true)
    try {
      const res = await fetch("/api/checkout/cancelar-tentativa", {
        method: "POST",
      })
      const data = (await res.json()) as {
        error?: string
        cancelado?: boolean
        liberado?: boolean
        ativado?: boolean
        confirmado?: boolean
        processo?: ProcessoAbertoInfo
      }

      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível cancelar a tentativa.")
        return
      }

      if (data.ativado || data.confirmado) {
        toast.success(
          data.processo?.mensagem ??
            "Pagamento confirmado. Sua assinatura está sendo ativada.",
        )
        onAtivado?.()
        return
      }

      toast.success(
        data.processo?.mensagem ??
          "Tentativa cancelada. Você já pode iniciar um novo pagamento.",
      )
      onCancelado?.()
    } catch {
      toast.error("Erro ao cancelar a tentativa.")
    } finally {
      setCancelando(false)
    }
  }

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 space-y-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-amber-700 dark:text-amber-400">
          Pagamento em andamento
        </p>
        <p className="mt-2 text-sm text-foreground leading-relaxed">
          {processo.mensagem}
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {podeAguardar ? (
          <button
            type="button"
            onClick={() => {
              toast.message("Tudo certo — vamos aguardar a confirmação.")
              onAguardar?.()
            }}
            className="rounded-xl bg-[#1F5C3F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2558d4]"
          >
            Aguardar
          </button>
        ) : null}

        {podeAtualizar ? (
          <button
            type="button"
            disabled={atualizando}
            onClick={() => void atualizarTentativa()}
            className="rounded-xl border border-[#1F5C3F]/40 px-5 py-3 text-sm font-semibold text-[#1F5C3F] hover:bg-[#1F5C3F]/10 disabled:opacity-60"
          >
            {atualizando ? "Atualizando…" : "Atualizar"}
          </button>
        ) : null}

        {podeCancelar ? (
          <button
            type="button"
            disabled={cancelando}
            onClick={() => void cancelarTentativa()}
            className="rounded-xl border border-border px-5 py-3 text-sm font-semibold text-foreground hover:bg-surface disabled:opacity-60"
          >
            {cancelando ? "Cancelando…" : "Cancelar tentativa"}
          </button>
        ) : null}
      </div>

      {processo.estado === "recycling" ? (
        <p className="text-xs text-muted">
          Não é possível iniciar outra cobrança enquanto o Mercado Pago retenta.
          Você receberá um e-mail quando houver novidade.
        </p>
      ) : null}
    </div>
  )
}

/** Extrai `processo` de uma resposta 409 (ou payload parcial). */
export function extrairProcessoAberto(
  data: unknown,
): ProcessoAbertoInfo | null {
  if (!data || typeof data !== "object") return null
  const processo = (data as { processo?: unknown }).processo
  if (!processo || typeof processo !== "object") return null
  const p = processo as Partial<ProcessoAbertoInfo>
  if (typeof p.estado !== "string" || typeof p.mensagem !== "string") {
    return null
  }
  return {
    estado: p.estado as ProcessoAbertoInfo["estado"],
    mensagem: p.mensagem,
    desde: p.desde ?? null,
    acoes: Array.isArray(p.acoes)
      ? (p.acoes as ProcessoAbertoInfo["acoes"])
      : [],
    claimId: p.claimId ?? null,
    preferenceId: p.preferenceId ?? null,
    paymentId: p.paymentId ?? null,
    preapprovalId: p.preapprovalId ?? null,
    subscriptionId: p.subscriptionId ?? null,
  }
}
