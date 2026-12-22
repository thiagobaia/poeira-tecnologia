import { cn } from "@/lib/cn";
import Link from "next/link";
import type { ComponentProps } from "react";

type CardProps = ComponentProps<"div"> & {
  padding?: "sm" | "md" | "lg" | "none";
};

const paddingClasses = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

/**
 * Card único do painel: superfície do tema, borda neutra de 1px, raio 12px,
 * sem borda colorida, sem degradê e sem sombra. Nunca um card dentro de
 * outro — dentro de card, use seção com título.
 */
const cardBase = "rounded-xl border border-border bg-surface";

export function Card({
  className,
  padding = "md",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(cardBase, paddingClasses[padding], className)}
      {...props}
    >
      {children}
    </div>
  );
}

type CardLinkProps = ComponentProps<typeof Link>;

export function CardLink({ className, children, ...props }: CardLinkProps) {
  return (
    <Link
      className={cn(
        cardBase,
        "block p-5 transition-colors hover:bg-concreto/[0.02]",
        className,
      )}
      {...props}
    >
      {children}
    </Link>
  );
}
