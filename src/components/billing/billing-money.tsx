import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import type { ComponentProps } from "react";

type BillingMoneyProps = Omit<ComponentProps<"span">, "children"> & {
  valor: number | string;
  /** Destaque com cor de ação. */
  destaque?: boolean;
};

/** Valor monetário com numerais tabulares. */
export function BillingMoney({
  valor,
  destaque = false,
  className,
  ...props
}: BillingMoneyProps) {
  const n = typeof valor === "string" ? Number(valor) : valor;
  const texto = Number.isFinite(n) ? formatarMoeda(n) : String(valor);

  return (
    <span
      className={cn(
        "tabular-nums font-semibold",
        destaque ? "text-[var(--signal)]" : "text-[var(--ink)]",
        className,
      )}
      {...props}
    >
      {texto}
    </span>
  );
}
