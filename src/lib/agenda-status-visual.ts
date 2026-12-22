import type { CSSProperties } from "react";
import type { StatusAgendamento } from "@/generated/prisma/client";

/** Borda esquerda (3px) e destaque por status na agenda e histórico do cliente. */
export const AGENDA_STATUS_STRIPE: Record<StatusAgendamento, string> = {
  CONFIRMADO: "var(--agenda-status-confirmado)",
  AGUARDANDO: "var(--agenda-status-aguardando)",
  COMPARECEU: "var(--agenda-status-compareceu)",
  FALTOU: "var(--agenda-status-faltou)",
  CANCELADO: "var(--agenda-status-cancelado)",
};

/** Variável CSS da barra lateral — usar com a classe `agenda-status-card`. */
export function getAgendaStatusCardStyle(
  status: StatusAgendamento,
): CSSProperties {
  return {
    ["--agenda-status-stripe-color" as string]: AGENDA_STATUS_STRIPE[status],
  };
}
