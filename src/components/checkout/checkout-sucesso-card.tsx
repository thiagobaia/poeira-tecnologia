"use client"

import { Check } from "lucide-react"
import Link from "next/link"

type CheckoutSucessoCardProps = {
  planoNome: string
  proximaCobranca: string | null
  /** Override do título (ex.: upgrade). Default: "Plano ativado". */
  titulo?: string
  /** Override do subtítulo abaixo do título. */
  subtitulo?: string
  ctaHref?: string
  ctaLabel?: string
}

function formatarData(iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

export function CheckoutSucessoCard({
  planoNome,
  proximaCobranca,
  titulo = "Plano ativado",
  subtitulo,
  ctaHref = "/dashboard",
  ctaLabel = "Ir para o painel",
}: CheckoutSucessoCardProps) {
  const dataFormatada = formatarData(proximaCobranca)

  return (
    <div
      className="checkout-sucesso-card rounded-2xl border border-border bg-surface p-8 shadow-card sm:p-10"
      role="status"
      aria-live="polite"
      data-checkout-status="ativado"
    >
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--status-confirmado)_14%,var(--surface))]">
        <Check
          className="checkout-sucesso-check h-8 w-8 text-[var(--status-confirmado)]"
          strokeWidth={2.75}
          aria-hidden
        />
      </div>

      <p className="checkout-typo-label mt-6 text-center uppercase tracking-[0.14em]">
        Pronto
      </p>
      <h2 className="mt-2 text-center font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
        {titulo}
      </h2>
      <p className="checkout-typo-aux mt-3 text-center text-base">
        {subtitulo ? (
          subtitulo
        ) : (
          <>
            {planoNome}
            {dataFormatada ? (
              <>
                {" "}
                · próxima cobrança em{" "}
                <span className="font-semibold text-foreground">
                  {dataFormatada}
                </span>
              </>
            ) : null}
          </>
        )}
      </p>

      <Link href={ctaHref} className="checkout-cta mt-8 w-full">
        {ctaLabel}
      </Link>
    </div>
  )
}
