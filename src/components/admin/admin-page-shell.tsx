import { cn } from "@/lib/cn";
import type { ComponentProps, ReactNode } from "react";

type AdminPageShellProps = {
  title: string;
  description?: string;
  /** Mantido por compatibilidade; o painel novo não mostra o rótulo acima do título. */
  eyebrow?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** Cabeçalho das telas do painel: título grande, frase curta e ações à direita, na mesma linha. */
export function AdminPageShell({ title, description, actions, children, className }: AdminPageShellProps) {
  return (
    <section className={cn("admin-page-card admin-novo min-w-0 max-w-full", className)}>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-2">
        <div className="min-w-0">
          <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-[-0.035em] text-foreground sm:text-[40px]">{title}</h1>
          {description ? <p className="mt-2 max-w-2xl text-[15px] text-muted">{description}</p> : null}
        </div>
        {actions ? <div className="admin-acoes flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </section>
  );
}

type AdminCardProps = ComponentProps<"div"> & {
  /** Sem realce no hover (formulários, blocos estáticos). */
  static?: boolean;
};

export function AdminCard({ className, static: isStatic = false, children, ...props }: AdminCardProps) {
  return (
    <div className={cn("admin-card", isStatic && "admin-card--static", className)} {...props}>
      {children}
    </div>
  );
}
