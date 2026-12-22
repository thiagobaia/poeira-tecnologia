import {
  STATUS_VISUAL_CONFIG,
  type StatusVisualAtendimento,
} from "@/lib/atendimento-status";
import { isDogWalker, isHotelCreche } from "@/lib/nicho-vocabulario";

export const DEFAULT_MAX_PETS_POR_SLOT = 5;
export const DEFAULT_MAX_VAGAS = 10;

const LABELS_WALKER: Partial<Record<StatusVisualAtendimento, string>> = {
  AGUARDANDO: "Agendado",
  HORA_CHEGOU: "Buscando",
  EM_ATENDIMENTO: "Passeando",
  CONCLUIDO: "Entregue",
};

const LABELS_HOTEL: Partial<Record<StatusVisualAtendimento, string>> = {
  AGUARDANDO: "Reservado",
  HORA_CHEGOU: "Check-in",
  EM_ATENDIMENTO: "Hospedado",
  CONCLUIDO: "Check-out",
};

export function labelStatusVisual(
  status: StatusVisualAtendimento,
  subSegmento?: string | null,
): string {
  if (isDogWalker(subSegmento) && LABELS_WALKER[status]) {
    return LABELS_WALKER[status]!;
  }
  if (isHotelCreche(subSegmento) && LABELS_HOTEL[status]) {
    return LABELS_HOTEL[status]!;
  }
  return STATUS_VISUAL_CONFIG[status].label;
}

export function statusVisualConfig(
  status: StatusVisualAtendimento,
  subSegmento?: string | null,
) {
  const base = STATUS_VISUAL_CONFIG[status];
  return { ...base, label: labelStatusVisual(status, subSegmento) };
}

export function abasStatusAtendimento(subSegmento?: string | null) {
  if (isDogWalker(subSegmento)) {
    return [
      { value: "todos" as const, label: "Todos" },
      { value: "aguardando" as const, label: "Agendados" },
      { value: "em_atendimento" as const, label: "Passeando" },
      { value: "concluidos" as const, label: "Entregues" },
      { value: "cancelados" as const, label: "Cancelados" },
    ];
  }
  if (isHotelCreche(subSegmento)) {
    return [
      { value: "todos" as const, label: "Todos" },
      { value: "aguardando" as const, label: "Reservados" },
      { value: "em_atendimento" as const, label: "Hospedados" },
      { value: "concluidos" as const, label: "Check-out" },
      { value: "cancelados" as const, label: "Cancelados" },
    ];
  }
  return [
    { value: "todos" as const, label: "Todos" },
    { value: "aguardando" as const, label: "Aguardando" },
    { value: "em_atendimento" as const, label: "Em atendimento" },
    { value: "concluidos" as const, label: "Concluídos" },
    { value: "cancelados" as const, label: "Cancelados" },
  ];
}
