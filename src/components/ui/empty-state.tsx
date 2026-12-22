import { IconeAtendimento } from "@/components/tenant/icone-atendimento";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

/**
 * Estado vazio dentro do painel: ícone do nicho 32px num círculo suave,
 * título 15px/600, uma linha de explicação e um botão principal.
 */
export function EmptyState({
  titulo,
  texto,
  acao,
  icone,
  nicho,
  subSegmento,
  className,
}: {
  titulo: string;
  texto?: ReactNode;
  acao?: ReactNode;
  /** Ícone próprio; sem ele, vai o ícone do nicho. */
  icone?: ReactNode;
  nicho?: string | null;
  subSegmento?: string | null;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-4 py-10 text-center", className)}>
      <span
        className="flex size-16 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-text,var(--accent))] [&_svg]:size-8"
        aria-hidden
      >
        {icone ?? <IconeAtendimento nicho={nicho} subSegmento={subSegmento} strokeWidth={1.75} />}
      </span>
      <p className="mt-4 text-[15px] font-semibold text-foreground">{titulo}</p>
      {texto ? <p className="mt-1 max-w-md text-sm text-aco">{texto}</p> : null}
      {acao ? <div className="mt-5">{acao}</div> : null}
    </div>
  );
}
