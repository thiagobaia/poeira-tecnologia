import type { CSSProperties } from "react";
import type { StatusVisualAtendimento } from "@/lib/atendimento-status";

/** Barra esquerda sólida (3px) por estado na fila de atendimentos — tokens compartilhados com a Agenda. */
export const ATENDIMENTO_STATUS_STRIPE: Record<StatusVisualAtendimento, string> = {
  AGUARDANDO: "var(--agenda-status-aguardando)",
  HORA_CHEGOU: "var(--agenda-status-aguardando)",
  ATRASADO: "var(--agenda-status-faltou)",
  EM_ATENDIMENTO: "var(--agenda-status-confirmado)",
  CONCLUIDO: "var(--agenda-status-compareceu)",
  CANCELADO: "var(--agenda-status-cancelado)",
  FALTOU: "var(--agenda-status-faltou)",
};

/** Variável CSS da barra lateral — usar com a classe `agenda-status-card`. */
export function getAtendimentoStatusCardStyle(
  status: StatusVisualAtendimento,
): CSSProperties {
  return {
    ["--agenda-status-stripe-color" as string]: ATENDIMENTO_STATUS_STRIPE[status],
  };
}
