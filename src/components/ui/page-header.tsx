import { cn } from "@/lib/cn";
import Link from "next/link";
import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  /** Botões à direita, na mesma linha do título. */
  actions?: ReactNode;
  /** Abas coladas na base da faixa (nunca acima do título). */
  tabs?: ReactNode;
  /** Link de volta acima do título (telas de formulário). */
  voltar?: { href: string; label: string };
  align?: "left" | "center";
  className?: string;
};

/**
 * Cabeçalho da página: faixa branca de largura total com borda embaixo.
 * Sempre o primeiro elemento da página (encosta no topo do PageShell).
 * Título 28px/700, descrição 14px, ações à direita, abas na base.
 */
export function PageHeader({
  title,
  description,
  actions,
  tabs,
  voltar,
  align = "left",
  className,
}: PageHeaderProps) {
  const centro = align === "center";
  return (
    <header
      className={cn(
        "page-header-faixa relative isolate -mx-4 -mt-4 mb-6 min-w-0 px-4 pt-6 md:-mx-8 md:-mt-8 md:px-8 md:pt-8",
        tabs ? "pb-0" : "pb-6",
        centro && "text-center",
        className,
      )}
    >
      {voltar ? (
        <Link
          href={voltar.href}
          className="mb-3 inline-block text-sm text-aco transition-colors hover:text-foreground"
        >
          ← {voltar.label}
        </Link>
      ) : null}
      <div
        className={cn(
          "flex flex-col gap-3",
          !centro && "sm:flex-row sm:items-start sm:justify-between sm:gap-4",
        )}
      >
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight text-foreground">
            {title}
          </h1>
          {description ? (
            <p
              className={cn(
                "mt-1 text-sm leading-normal text-aco",
                centro && "mx-auto max-w-2xl",
              )}
            >
              {description}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {tabs ? <div className="page-header-abas mt-5">{tabs}</div> : null}
    </header>
  );
}
