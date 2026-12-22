"use client"

import { useEffect, useState } from "react"

type AvisoCheckoutBannerProps = {
  mensagem: string
}

/** Banner + toast quando o usuário foi redirecionado de /checkout bloqueado. */
export function AvisoCheckoutBanner({ mensagem }: AvisoCheckoutBannerProps) {
  const [visivel, setVisivel] = useState(true)

  useEffect(() => {
    // Limpa o query param sem recarregar (evita reaparecer no refresh).
    try {
      const url = new URL(window.location.href)
      if (url.searchParams.has("avisoCheckout")) {
        url.searchParams.delete("avisoCheckout")
        window.history.replaceState({}, "", url.pathname + url.search)
      }
    } catch {
      /* ignore */
    }
  }, [])

  if (!visivel) return null

  return (
    <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
      <div className="flex items-start justify-between gap-3">
        <p>{mensagem}</p>
        <button
          type="button"
          onClick={() => setVisivel(false)}
          className="shrink-0 text-xs font-semibold text-muted hover:text-foreground"
        >
          Fechar
        </button>
      </div>
    </div>
  )
}
