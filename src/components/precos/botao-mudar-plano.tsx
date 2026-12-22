"use client"

import { cn } from "@/lib/cn"
import Link from "next/link"

type BotaoMudarPlanoProps = {
  planId: string
  planoNome: string
  destaque: boolean
  label: string
  /** Se false, leva ao painel com aviso em vez de /checkout. */
  checkoutPermitido?: boolean
  avisoCheckout?: string | null
  /** Upgrade/downgrade: link para página dedicada de checkout. */
  modoMudanca?: "upgrade" | "downgrade" | null
  /** Plano atual (necessário no link de upgrade/downgrade). */
  planoAtualId?: string | null
  /** Campanha vigente em /precos — para aviso se expirar no checkout. */
  campanhaId?: string | null
}

export function BotaoMudarPlano({
  planId,
  planoNome,
  destaque,
  label,
  checkoutPermitido = true,
  avisoCheckout = null,
  modoMudanca = null,
  planoAtualId = null,
  campanhaId = null,
}: BotaoMudarPlanoProps) {
  const className = cn(
    "mt-8 flex w-full items-center justify-center rounded-xl py-3 text-sm font-semibold transition",
    destaque
      ? "bg-white text-[#1F5C3F] hover:bg-white/90"
      : "bg-[#1F5C3F] text-white hover:bg-[#2558d4]",
  )

  const campanhaQs = campanhaId
    ? `campanha=${encodeURIComponent(campanhaId)}`
    : ""

  if (modoMudanca === "upgrade" && planoAtualId) {
    const parts = [
      `modo=upgrade`,
      `planoAtualId=${encodeURIComponent(planoAtualId)}`,
      campanhaQs,
    ].filter(Boolean)
    const href = `/checkout/${planId}?${parts.join("&")}`
    return (
      <Link href={href} aria-label={label} className={className}>
        {label}
      </Link>
    )
  }

  if (modoMudanca === "downgrade" && planoAtualId) {
    const parts = [
      `modo=downgrade`,
      `planoAtualId=${encodeURIComponent(planoAtualId)}`,
      campanhaQs,
    ].filter(Boolean)
    const href = `/checkout/${planId}?${parts.join("&")}`
    return (
      <Link href={href} aria-label={label} className={className}>
        {label}
      </Link>
    )
  }

  const href = checkoutPermitido
    ? `/checkout/${planId}${campanhaQs ? `?${campanhaQs}` : ""}`
    : `/dashboard${avisoCheckout ? `?avisoCheckout=${avisoCheckout}` : ""}`

  return (
    <Link
      href={href}
      aria-label={
        checkoutPermitido
          ? label
          : `Checkout indisponível para ${planoNome}`
      }
      className={className}
    >
      {checkoutPermitido ? label : "Ver meu plano"}
    </Link>
  )
}
