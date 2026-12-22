import { cn } from "@/lib/cn";
import type { ComponentProps, ReactNode } from "react";

/**
 * Contextos de acento do painel.
 * Módulos sem token próprio reutilizam acentos já existentes (sem cores novas):
 * - atendimentos / profissionais → agenda
 * - produtos / planos → financeiro
 * - neutro → concreto
 */
export type PremiumAccentContext =
  | "clientes"
  | "servicos"
  | "avaliacoes"
  | "agenda"
  | "financeiro"
  | "atendimentos"
  | "produtos"
  | "planos"
  | "profissionais"
  | "painel"
  | "neutro";

type PremiumPageCardProps = ComponentProps<"section"> & {
  context: PremiumAccentContext;
};

export function PremiumPageCard({
  context,
  className,
  children,
  ...props
}: PremiumPageCardProps) {
  return (
    <section
      className={cn("premium-page-card text-foreground", className)}
      data-accent-context={context}
      {...props}
    >
      {children}
    </section>
  );
}

type PremiumCardProps = ComponentProps<"article"> & {
  context: PremiumAccentContext;
  hoverable?: boolean;
  interactive?: boolean;
  padding?: "sm" | "md";
  variant?: "default" | "catalogo";
};

const paddingClasses = {
  sm: "p-4",
  md: "p-5",
};

export function PremiumCard({
  context,
  hoverable = false,
  interactive = false,
  padding = "md",
  variant = "default",
  className,
  children,
  onClick,
  ...props
}: PremiumCardProps) {
  const isCatalogo = variant === "catalogo";

  return (
    <article
      className={cn(
        "premium-card text-foreground",
        !isCatalogo && paddingClasses[padding],
        isCatalogo && "premium-card--catalogo",
        hoverable && "premium-card--hoverable",
        interactive && "premium-card--interactive",
        className,
      )}
      data-accent-context={context}
      onClick={onClick}
      onKeyDown={
        interactive && onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.currentTarget.click();
              }
            }
          : undefined
      }
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      {...props}
    >
      {children}
    </article>
  );
}

type PremiumCardGridProps = {
  children: ReactNode;
  className?: string;
};

export function PremiumCardGrid({ children, className }: PremiumCardGridProps) {
  return <div className={cn("premium-card-grid", className)}>{children}</div>;
}
