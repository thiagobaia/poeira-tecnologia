import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

type BillingSectionProps = {
  titulo: string;
  descricao?: string | null;
  children?: ReactNode;
  className?: string;
};

/** Seção interna (sem moldura coral — só o card principal usa SignatureFrame). */
export function BillingSection({
  titulo,
  descricao,
  children,
  className,
}: BillingSectionProps) {
  return (
    <div className={cn("mt-6 border-t border-[var(--line)] pt-6", className)}>
      <p className="text-base font-semibold text-[var(--ink)]">{titulo}</p>
      {descricao ? (
        <p className="mt-0.5 text-sm text-[var(--slate)]">{descricao}</p>
      ) : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}
