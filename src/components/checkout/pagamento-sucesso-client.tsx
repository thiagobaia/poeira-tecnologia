"use client"

import { useEffect } from "react"

/**
 * Página legada pós-checkout — celebração agora é no painel.
 * Redireciona imediatamente para /dashboard.
 */
export function PagamentoSucessoClient() {
  useEffect(() => {
    window.location.replace("/dashboard")
  }, [])

  return (
    <div className="relative z-10 w-full max-w-lg text-center">
      <div className="mx-auto h-16 w-16 animate-pulse rounded-full bg-[#1F5C3F]/30" />
      <p className="mt-6 text-sm text-white/50">Abrindo seu painel…</p>
    </div>
  )
}
