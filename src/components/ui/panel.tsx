import { cn } from "@/lib/cn";
import type { ComponentProps, ReactNode } from "react";

type PanelProps = Omit<ComponentProps<"section">, "title"> & {
  /** Título do painel (15px/600). */
  title?: ReactNode;
  /** Uma ação à direita do título: botão secundário ou link. */
  action?: ReactNode;
  /** Rodapé com borda em cima (ações do painel). */
  footer?: ReactNode;
  /** false: corpo sem padding (listas e tabelas encostam na borda). */
  padded?: boolean;
  bodyClassName?: string;
};

/**
 * Painel: contêiner de seção do painel. Fundo branco, borda neutra, raio
 * 12px; cabeçalho opcional (título + 1 ação) com divisória; corpo 20px.
 * Todo conteúdo da página mora num painel — nada solto no fundo.
 */
export function Panel({
  title,
  action,
  footer,
  padded = true,
  className,
  bodyClassName,
  children,
  ...props
}: PanelProps) {
  return (
    <section
      className={cn("panel min-w-0 rounded-xl border border-border bg-surface", className)}
      {...props}
    >
      {title || action ? (
        <header className="flex min-h-[52px] items-center justify-between gap-3 border-b border-border px-5 py-4">
          {title ? (
            <h2 className="min-w-0 text-[15px] font-semibold leading-tight text-foreground">
              {title}
            </h2>
          ) : (
            <span />
          )}
          {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
        </header>
      ) : null}
      <div className={cn(padded && "p-5", bodyClassName)}>{children}</div>
      {footer ? (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-3">
          {footer}
        </footer>
      ) : null}
    </section>
  );
}

/** Lista dentro do painel: linhas com divisória de 1px e hover cinza leve. */
export function PanelRows({ className, ...props }: ComponentProps<"ul">) {
  return <ul className={cn("panel-linhas", className)} {...props} />;
}

/** Grade da página: principal (8 colunas) + lateral (4) no computador. */
export function PanelGrid({
  lateral,
  children,
  className,
}: {
  lateral?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  if (!lateral) return <div className={cn("space-y-6", className)}>{children}</div>;
  return (
    <div className={cn("grid gap-6 lg:grid-cols-12 lg:items-start", className)}>
      <div className="min-w-0 space-y-6 lg:col-span-8">{children}</div>
      <div className="min-w-0 space-y-6 lg:col-span-4">{lateral}</div>
    </div>
  );
}
