import { IconLock } from "@/components/design/icons"
import type { SiteBrandLogos } from "@/lib/site-config"
import Link from "next/link"

type CheckoutHeaderProps = {
  logos: SiteBrandLogos
  voltarHref?: string
  voltarTexto?: string
  /** Visual do design system de cobrança (downgrade). */
  variant?: "default" | "ds"
}

export function CheckoutHeader({
  logos,
  voltarHref = "/precos",
  voltarTexto = "Voltar aos planos",
  variant = "default",
}: CheckoutHeaderProps) {
  const isDs = variant === "ds"

  const logo = (
    <Link
      href="/"
      className="checkout-focus-ring flex min-h-11 shrink-0 items-center rounded-lg"
    >
      {logos.logoTextoPreto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logos.logoTextoPreto}
          alt="Poeira Tecnologia"
          className="h-8 w-auto"
        />
      ) : (
        <span
          className={
            isDs
              ? "text-xl font-semibold text-[var(--ink)]"
              : "font-display text-xl font-bold text-foreground"
          }
        >
          Poeira Tecnologia
        </span>
      )}
    </Link>
  )

  if (isDs) {
    return (
      <header className="ds-checkout-header z-50">
        <div className="ds-checkout-header__inner">
          {logo}
          <p className="ds-checkout-header__meta">
            <span className="ds-checkout-header__lock" aria-hidden>
              <IconLock size={16} />
            </span>
            Checkout seguro
          </p>
          <Link href={voltarHref} className="ds-checkout-header__voltar">
            {voltarTexto}
          </Link>
        </div>
      </header>
    )
  }

  return (
    <header className="z-50 border-b border-[var(--site-header-border)] bg-[var(--site-header-bg)]">
      <div className="mx-auto flex w-full max-w-[75rem] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        {logo}

        <p className="checkout-typo-aux hidden items-center gap-1.5 font-medium sm:flex">
          <IconLock size={16} className="text-accent" />
          Checkout seguro
        </p>

        <Link
          href={voltarHref}
          className="checkout-focus-ring rounded-lg px-2 py-2 text-[0.9375rem] font-semibold text-accent underline-offset-4 transition-colors hover:underline"
        >
          {voltarTexto}
        </Link>
      </div>
    </header>
  )
}
