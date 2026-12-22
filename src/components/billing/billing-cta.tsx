import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type BillingCtaProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "primario" | "secundario" | "perigo";
  children: ReactNode;
};

export function BillingCta({
  variante = "primario",
  className,
  children,
  ...props
}: BillingCtaProps) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] px-5 py-3 text-sm font-semibold transition-colors disabled:opacity-50",
        variante === "primario" &&
          "bg-[var(--signal)] text-white hover:brightness-95",
        variante === "secundario" &&
          "border border-[var(--line)] bg-[var(--card)] text-[var(--slate)] hover:border-[var(--signal)] hover:text-[var(--ink)]",
        variante === "perigo" &&
          "bg-[var(--error)] text-white hover:brightness-95",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
