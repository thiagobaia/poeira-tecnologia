"use client"

import { dispararConfete } from "@/lib/confetti"
import { X } from "lucide-react"
import { useEffect, useRef, useState } from "react"

type BoasVindasOverlayProps = {
  planoNome: string
}

/**
 * Celebração no painel na 1ª ativação (nunca renovação).
 * Consome `mostrarBoasVindas` ao EXIBIR — não só ao fechar — para não
 * reaparecer se o cliente recarregar sem clicar em "Obrigado".
 */
export function BoasVindasOverlay({ planoNome }: BoasVindasOverlayProps) {
  const [aberto, setAberto] = useState(true)
  const marcado = useRef(false)
  const cleanupConfete = useRef<(() => void) | undefined>(undefined)

  useEffect(() => {
    if (!aberto) return

    if (!marcado.current) {
      marcado.current = true
      void fetch("/api/dashboard/boas-vindas", { method: "POST" }).catch(() => {
        marcado.current = false
      })
    }

    cleanupConfete.current = dispararConfete({ full: true, durationMs: 2800 })
    return () => {
      cleanupConfete.current?.()
    }
  }, [aberto])

  function fechar() {
    cleanupConfete.current?.()
    setAberto(false)
  }

  if (!aberto) return null

  const plano = planoNome.trim() || "seu plano"

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="boas-vindas-titulo"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-border bg-surface p-8 shadow-card sm:p-10">
        <button
          type="button"
          onClick={fechar}
          className="absolute right-4 top-4 rounded-lg p-2 text-muted transition-colors hover:bg-foreground/5 hover:text-foreground"
          aria-label="Fechar"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#1F5C3F]/10">
          <span className="text-3xl text-[#1F5C3F]" aria-hidden>
            ✓
          </span>
        </div>

        <h2
          id="boas-vindas-titulo"
          className="mt-6 text-center font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Bem-vindo ao {plano}!
        </h2>
        <p className="mt-3 text-center text-base text-muted">
          Sua assinatura está ativa.
        </p>

        <button
          type="button"
          onClick={fechar}
          className="mt-8 w-full rounded-xl bg-[#1F5C3F] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#2558d4]"
        >
          Obrigado
        </button>
      </div>
    </div>
  )
}
