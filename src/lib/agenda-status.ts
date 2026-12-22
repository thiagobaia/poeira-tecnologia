import type { StatusAgendamento } from "@/generated/prisma/client";

export const STATUS_AGENDAMENTO_LABELS: Record<StatusAgendamento, string> = {
  CONFIRMADO: "Confirmado",
  AGUARDANDO: "Aguardando",
  COMPARECEU: "Compareceu",
  FALTOU: "Faltou",
  CANCELADO: "Cancelado",
};

export const STATUS_AGENDAMENTO_VARIANT: Record<
  StatusAgendamento,
  "confirmado" | "warning" | "neutral" | "cancelado"
> = {
  CONFIRMADO: "confirmado",
  AGUARDANDO: "warning",
  COMPARECEU: "confirmado",
  FALTOU: "neutral",
  CANCELADO: "cancelado",
};

export const STATUS_ATIVOS_CALENDARIO: StatusAgendamento[] = [
  "CONFIRMADO",
  "AGUARDANDO",
  "COMPARECEU",
  "FALTOU",
];

export function isStatusBloqueante(status: StatusAgendamento) {
  return status !== "CANCELADO";
}
