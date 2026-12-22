import type { StatusAgendamento } from "@/generated/prisma/client";

export type TipoEntradaAtendimento = "AGENDADO" | "ENCAIXE" | "PRESENCIAL";

export type StatusVisualAtendimento =
  | "AGUARDANDO"
  | "HORA_CHEGOU"
  | "EM_ATENDIMENTO"
  | "CONCLUIDO"
  | "ATRASADO"
  | "CANCELADO"
  | "FALTOU";

export const STATUS_VISUAL_CONFIG: Record<
  StatusVisualAtendimento,
  { label: string; color: string; bgColor: string }
> = {
  AGUARDANDO: {
    label: "Aguardando",
    color: "#F59E0B",
    bgColor: "rgba(245, 158, 11, 0.12)",
  },
  HORA_CHEGOU: {
    label: "Hora chegou",
    color: "#F97316",
    bgColor: "rgba(249, 115, 22, 0.12)",
  },
  EM_ATENDIMENTO: {
    label: "Em atendimento",
    color: "#22C55E",
    bgColor: "rgba(34, 197, 94, 0.12)",
  },
  CONCLUIDO: {
    label: "Concluído",
    color: "#22C55E",
    bgColor: "rgba(34, 197, 94, 0.12)",
  },
  ATRASADO: {
    label: "Atrasado",
    color: "#EF4444",
    bgColor: "rgba(239, 68, 68, 0.12)",
  },
  CANCELADO: {
    label: "Cancelado",
    color: "#374151",
    bgColor: "rgba(55, 65, 81, 0.12)",
  },
  FALTOU: {
    label: "Faltou",
    color: "#EF4444",
    bgColor: "rgba(239, 68, 68, 0.12)",
  },
};

const QUINZE_MIN_MS = 15 * 60_000;

type CalcularStatusVisualInput = {
  status: StatusAgendamento;
  dataHoraInicio: Date;
  chamadoEm: Date | null;
  tipoEntrada: string;
  agora?: Date;
};

export function calcularStatusVisual({
  status,
  dataHoraInicio,
  chamadoEm,
  tipoEntrada,
  agora = new Date(),
}: CalcularStatusVisualInput): StatusVisualAtendimento {
  if (status === "CANCELADO") return "CANCELADO";
  if (status === "FALTOU") return "FALTOU";
  if (status === "COMPARECEU") return "CONCLUIDO";

  if (
    chamadoEm &&
    (status === "CONFIRMADO" || status === "AGUARDANDO")
  ) {
    return "EM_ATENDIMENTO";
  }

  const isSemHorario =
    tipoEntrada === "ENCAIXE" || tipoEntrada === "PRESENCIAL";

  if (isSemHorario) {
    return "AGUARDANDO";
  }

  const inicioMs = dataHoraInicio.getTime();
  const agoraMs = agora.getTime();

  if (inicioMs > agoraMs) {
    return "AGUARDANDO";
  }

  if (inicioMs > agoraMs - QUINZE_MIN_MS) {
    return "HORA_CHEGOU";
  }

  return "ATRASADO";
}

export function formatarTempoRelativo(
  dataHoraInicio: Date,
  agora: Date = new Date(),
): string {
  const diffMs = dataHoraInicio.getTime() - agora.getTime();
  const diffMin = Math.round(Math.abs(diffMs) / 60_000);

  if (diffMin < 1) {
    return "agora";
  }

  if (diffMs > 0) {
    if (diffMin < 60) return `em ${diffMin}min`;
    const min = diffMin % 60;
    return min === 0 ? `em ${Math.floor(diffMin / 60)}h` : `em ${Math.floor(diffMin / 60)}h${String(min).padStart(2, "0")}`;
  }

  if (diffMin < 60) {
    return `há ${diffMin}min`;
  }

  const horas = Math.floor(diffMin / 60);
  const resto = diffMin % 60;
  if (resto === 0) {
    return `há ${horas}h`;
  }
  return `há ${horas}h ${resto}min`;
}

export type FiltroStatusAtendimento =
  | "todos"
  | "aguardando"
  | "em_atendimento"
  | "concluidos"
  | "cancelados";

export function matchesFiltroStatus(
  visual: StatusVisualAtendimento,
  filtro: FiltroStatusAtendimento,
): boolean {
  if (filtro === "todos") return true;
  if (filtro === "aguardando") {
    return (
      visual === "AGUARDANDO" ||
      visual === "HORA_CHEGOU" ||
      visual === "ATRASADO"
    );
  }
  if (filtro === "em_atendimento") return visual === "EM_ATENDIMENTO";
  if (filtro === "concluidos") return visual === "CONCLUIDO";
  if (filtro === "cancelados") {
    return visual === "CANCELADO" || visual === "FALTOU";
  }
  return true;
}
