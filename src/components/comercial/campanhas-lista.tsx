import { CAMPANHA_STATUS_LABELS } from "@/lib/campanhas-shared";
import type { CampanhaStatus } from "@/generated/prisma/client";
import { cn } from "@/lib/cn";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

export type CampanhaListaItem = {
  id: string;
  nome: string;
  status: CampanhaStatus;
  inicioEm: Date;
  fimEm: Date;
  criadaEm: Date;
  alvosCount: number;
};

type CampanhasListaProps = {
  campanhas: CampanhaListaItem[];
  statusFiltro?: string | null;
  basePath?: string;
  /** Sufixo do link de detalhe. Default `""` (página de detalhe). Admin/editar: `/editar`. */
  detailSuffix?: string;
  eyebrow?: string;
  /** Frame visual: comercial (default) ou admin. */
  variant?: "comercial" | "admin";
};

const FILTROS: { value: string; label: string }[] = [
  { value: "", label: "Todas" },
  { value: "RASCUNHO", label: "Rascunho" },
  { value: "EM_REVISAO", label: "Aguardando" },
  { value: "REVISAO_SOLICITADA", label: "Revisão" },
  { value: "APROVADA", label: "Aprovada" },
  { value: "CANCELADA", label: "Cancelada" },
];

const STATUS_BADGE: Record<CampanhaStatus, string> = {
  RASCUNHO:
    "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]",
  EM_REVISAO:
    "bg-[color-mix(in_srgb,var(--status-aguardando)_14%,transparent)] text-[var(--status-aguardando)]",
  APROVADA:
    "bg-[color-mix(in_srgb,var(--success)_12%,transparent)] text-[var(--success)]",
  REVISAO_SOLICITADA:
    "bg-[color-mix(in_srgb,var(--ember)_14%,transparent)] text-[var(--ember)]",
  CANCELADA:
    "bg-[color-mix(in_srgb,var(--error)_10%,transparent)] text-[var(--error)]",
};

function formatPeriodo(inicio: Date, fim: Date) {
  const fmt = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  });
  return `${fmt.format(inicio)} — ${fmt.format(fim)}`;
}

export function CampanhasLista({
  campanhas,
  statusFiltro,
  basePath = "/comercial/campanhas",
  detailSuffix = "",
  eyebrow = "Comercial",
  variant = "comercial",
}: CampanhasListaProps) {
  const isAdmin = variant === "admin";

  return (
    <section className={isAdmin ? "admin-page-card" : "comercial-page-card"}>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted">
            {eyebrow}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
            Campanhas
          </h1>
        </div>
        <Link
          href={`${basePath}/nova`}
          className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2.5 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[var(--accent-hover)]"
        >
          Nova campanha
        </Link>
      </header>

      <div
        className={cn(
          "p-4 sm:p-5",
          isAdmin ? "admin-card admin-card--static" : "comercial-inner-card",
        )}
      >
        <div className="mb-4 flex flex-wrap gap-1.5">
          {FILTROS.map((f) => {
            const ativo = (statusFiltro ?? "") === f.value;
            const href = f.value ? `${basePath}?status=${f.value}` : basePath;
            return (
              <Link
                key={f.value || "all"}
                href={href}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                  ativo
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--color-border-subtle)] text-muted hover:text-foreground",
                )}
              >
                {f.label}
              </Link>
            );
          })}
        </div>

        {campanhas.length === 0 ? (
          <p className="py-10 text-center text-[15px] text-muted">
            Nenhuma campanha neste filtro.
          </p>
        ) : (
          <ul className="space-y-3">
            {campanhas.map((c) => (
              <li key={c.id}>
                <Link
                  href={`${basePath}/${c.id}${detailSuffix}`}
                  className="flex items-start justify-between gap-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-card)] p-4 transition hover:border-[var(--accent)]/40 hover:shadow-[0_0_0_1px_var(--color-accent-muted)]"
                >
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-[15px] font-semibold text-foreground">
                      {c.nome}
                    </p>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
                        STATUS_BADGE[c.status],
                      )}
                    >
                      {CAMPANHA_STATUS_LABELS[c.status]}
                    </span>
                    <p className="text-sm text-muted">
                      {formatPeriodo(c.inicioEm, c.fimEm)} · {c.alvosCount} alvo
                      {c.alvosCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <ArrowUpRight
                    className="mt-0.5 h-5 w-5 shrink-0 text-muted"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
