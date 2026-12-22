"use client"

/**
 * Polling do status de checkout — mesma lógica para auto-poll e
 * "Verificar pagamento". Pausa com aba oculta; backoff em erro de rede.
 *
 * Sempre envia attemptId e/ou subscriptionId da tentativa em curso.
 */

import {
  CHECKOUT_POLL_BACKOFF_INICIAL_MS,
  CHECKOUT_POLL_INTERVALO_MS,
  proximoBackoffPoll,
  statusCheckoutDevePollar,
  type StatusCheckoutDuravel,
  type StatusCheckoutUi,
} from "@/lib/checkout-status"
import { useCallback, useEffect, useRef, useState } from "react"

export type CheckoutStatusResposta = {
  statusCheckout: StatusCheckoutDuravel
  expiresAt?: string | null
  subscriptionId?: string | null
  attemptId?: string | null
  attemptStatus?: string | null
  proximaCobranca?: string | null
  planoNome?: string | null
  estado?: string
  mensagem?: string | null
  error?: string
}

type Options = {
  subscriptionId?: string | null
  attemptId?: string | null
  /** Só polla quando true (ex.: Pix gerado ou cartão enviado). */
  ativo: boolean
  onStatus?: (status: StatusCheckoutDuravel, data: CheckoutStatusResposta) => void
}

export function useCheckoutStatusPoll({
  subscriptionId,
  attemptId,
  ativo,
  onStatus,
}: Options) {
  const [statusUi, setStatusUi] = useState<StatusCheckoutUi>("idle")
  const [statusDuravel, setStatusDuravel] =
    useState<StatusCheckoutDuravel | null>(null)
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [proximaCobranca, setProximaCobranca] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [verificandoManual, setVerificandoManual] = useState(false)

  const onStatusRef = useRef(onStatus)
  onStatusRef.current = onStatus
  const emVoo = useRef(false)
  const backoffMs = useRef(CHECKOUT_POLL_BACKOFF_INICIAL_MS)
  const abortRef = useRef<AbortController | null>(null)
  const ultimaFalhaRef = useRef(false)

  const consultar = useCallback(
    async (opts?: {
      manual?: boolean
    }): Promise<CheckoutStatusResposta | null> => {
      if (!subscriptionId && !attemptId) return null
      if (emVoo.current) return null
      emVoo.current = true
      if (opts?.manual) setVerificandoManual(true)

      abortRef.current?.abort()
      const ac = new AbortController()
      abortRef.current = ac

      try {
        const params = new URLSearchParams()
        if (subscriptionId) params.set("subscriptionId", subscriptionId)
        if (attemptId) params.set("attemptId", attemptId)
        const qs = params.toString() ? `?${params.toString()}` : ""
        const res = await fetch(`/api/checkout/status${qs}`, {
          signal: ac.signal,
          cache: "no-store",
        })
        if (!res.ok) {
          if (res.status === 401) {
            ultimaFalhaRef.current = true
            setStatusUi("falha_comunicacao")
            setMensagem("Sessão expirada. Faça login novamente.")
            return null
          }
          throw new Error("status_http")
        }
        const data = (await res.json()) as CheckoutStatusResposta
        if (!data.statusCheckout) {
          throw new Error("status_ausente")
        }

        ultimaFalhaRef.current = false
        backoffMs.current = CHECKOUT_POLL_BACKOFF_INICIAL_MS
        setStatusDuravel(data.statusCheckout)
        setStatusUi(data.statusCheckout)
        setExpiresAt(data.expiresAt ?? null)
        setProximaCobranca(data.proximaCobranca ?? null)
        setMensagem(data.mensagem ?? data.error ?? null)
        onStatusRef.current?.(data.statusCheckout, data)
        return data
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return null
        }
        ultimaFalhaRef.current = true
        setStatusUi("falha_comunicacao")
        setMensagem(
          "Não conseguimos consultar o status agora. Tentaremos de novo — isso não significa que o pagamento falhou.",
        )
        backoffMs.current = proximoBackoffPoll(backoffMs.current)
        return null
      } finally {
        emVoo.current = false
        if (opts?.manual) setVerificandoManual(false)
      }
    },
    [subscriptionId, attemptId],
  )

  const verificarPagamento = useCallback(async () => {
    return consultar({ manual: true })
  }, [consultar])

  useEffect(() => {
    if (!ativo) return
    if (!subscriptionId && !attemptId) return

    let cancelled = false
    let timer: number | undefined

    async function ciclo() {
      if (cancelled) return
      if (document.visibilityState === "hidden") {
        timer = window.setTimeout(ciclo, CHECKOUT_POLL_INTERVALO_MS)
        return
      }

      const data = await consultar()
      if (cancelled) return

      if (data?.statusCheckout && !statusCheckoutDevePollar(data.statusCheckout)) {
        return
      }

      const delay = ultimaFalhaRef.current
        ? backoffMs.current
        : CHECKOUT_POLL_INTERVALO_MS
      timer = window.setTimeout(ciclo, delay)
    }

    void ciclo()

    function onVisibility() {
      if (document.visibilityState === "visible" && !cancelled) {
        void consultar()
      }
    }
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      cancelled = true
      if (timer != null) window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVisibility)
      abortRef.current?.abort()
    }
  }, [ativo, subscriptionId, attemptId, consultar])

  return {
    statusUi,
    statusDuravel,
    expiresAt,
    proximaCobranca,
    mensagem,
    verificandoManual,
    verificarPagamento,
    setStatusUi,
    setStatusDuravel,
  }
}
