import Link from "next/link";

/** Faixa fina no topo de todas as telas durante o teste grátis. */
export function FaixaTrial({ dias, assinarHref }: { dias: number; assinarHref: string }) {
  const texto =
    dias <= 0 ? "último dia" : dias === 1 ? "falta 1 dia" : `faltam ${dias} dias`;
  return (
    <div
      role="status"
      data-faixa-trial
      className="flex items-center justify-center gap-3 border-b border-border bg-[color-mix(in_srgb,var(--accent)_8%,var(--surface))] px-4 py-1.5 text-sm text-foreground"
    >
      <span>
        Teste grátis · <strong className="font-semibold">{texto}</strong>
      </span>
      <Link
        href={assinarHref}
        className="rounded-lg bg-[var(--accent)] px-2.5 py-0.5 text-xs font-semibold text-white hover:opacity-90"
      >
        Assinar
      </Link>
    </div>
  );
}
