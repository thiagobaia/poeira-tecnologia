"use client";

import { cn } from "@/lib/cn";
import { petTemAlertaImportante } from "@/lib/petshop";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";

const LIMITE_TRUNCAR = 80;

export function montarTextoAlertaPet(
  alergias?: string | null,
  observacoes?: string | null,
): string {
  const partes: string[] = [];
  if (alergias?.trim()) partes.push(`Alergias: ${alergias.trim()}`);
  if (observacoes?.trim()) partes.push(observacoes.trim());
  return partes.join(" · ");
}

type PetAlertaInlineProps = {
  alergias?: string | null;
  observacoes?: string | null;
  className?: string;
};

/**
 * Mostra o alerta do pet direto no card (sem precisar clicar), com fundo
 * laranja sutil. Textos longos são truncados e abrem no hover ou no clique.
 */
export function PetAlertaInline({
  alergias,
  observacoes,
  className,
}: PetAlertaInlineProps) {
  const [expandido, setExpandido] = useState(false);
  const texto = montarTextoAlertaPet(alergias, observacoes);

  if (!texto) return null;

  const longo = texto.length > LIMITE_TRUNCAR;
  const exibido =
    longo && !expandido ? `${texto.slice(0, LIMITE_TRUNCAR).trimEnd()}...` : texto;

  return (
    <button
      type="button"
      title={longo ? texto : undefined}
      onClick={(event) => {
        event.stopPropagation();
        if (longo) setExpandido((valor) => !valor);
      }}
      className={cn(
        "flex w-full items-start gap-1.5 text-left text-sm leading-snug text-foreground",
        longo ? "cursor-pointer" : "cursor-default",
        className,
      )}
    >
      <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden />
      <span className="min-w-0">{exibido}</span>
    </button>
  );
}

export function PetAlertaIcone({
  alergias,
  observacoes,
  className,
}: PetAlertaInlineProps) {
  if (!petTemAlertaImportante(alergias, observacoes)) return null;

  const texto = montarTextoAlertaPet(alergias, observacoes);

  return (
    <span
      title={texto}
      aria-label={`Atenção: ${texto}`}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md p-0.5",
        className,
      )}
      style={{
        background:
          "color-mix(in srgb, var(--status-aguardando) 14%, transparent)",
        color: "var(--status-aguardando)",
      }}
    >
      <AlertTriangle size={14} aria-hidden />
    </span>
  );
}
