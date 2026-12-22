import { cn } from "@/lib/cn";
import type { ComponentProps } from "react";

const variants = {
  accent: "bg-luz-servico/15 text-luz-servico ring-1 ring-luz-servico/25",
  confirmado:
    "bg-status-confirmado/10 text-status-confirmado ring-1 ring-status-confirmado/20",
  success:
    "bg-status-confirmado/10 text-status-confirmado ring-1 ring-status-confirmado/20",
  warning:
    "bg-amber-500/10 text-amber-800 ring-1 ring-amber-500/30 dark:text-amber-200",
  neutral: "bg-aco/10 text-aco ring-1 ring-aco/15",
  cancelado: "bg-concreto/8 text-status-cancelado ring-1 ring-concreto/10",
  error:
    "bg-red-500/10 text-red-700 ring-1 ring-red-500/25 dark:text-red-300",
} as const;

type BadgeVariant = keyof typeof variants;

type BadgeProps = ComponentProps<"span"> & {
  variant?: BadgeVariant;
};

export function Badge({
  variant = "neutral",
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide",
        variants[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
