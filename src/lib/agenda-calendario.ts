import {
  getDiaSemanaFromDateKey,
  parseDateKey,
  toDateKeyBR,
} from "@/lib/agenda-date";
import type { DiaSemana } from "@/generated/prisma/client";

export type AgendaCalendarioConfig = {
  diasAbertos: DiaSemana[];
  limiteMaximoDias: number;
};

export type AgendaDateState =
  | "available"
  | "past"
  | "closed"
  | "beyond_limit"
  | "selected";

export function isDateKeyPast(dateKey: string, hojeKey = toDateKeyBR(new Date())) {
  return dateKey < hojeKey;
}

export function isDateKeyBeyondLimit(
  dateKey: string,
  limiteMaximoDias: number,
  hojeKey = toDateKeyBR(new Date()),
) {
  if (limiteMaximoDias <= 0) {
    return false;
  }

  const hoje = parseDateKey(hojeKey);
  const limite = new Date(hoje);
  limite.setDate(limite.getDate() + limiteMaximoDias);

  return parseDateKey(dateKey) > limite;
}

export function isDateKeyClosed(
  dateKey: string,
  diasAbertos: DiaSemana[],
) {
  if (diasAbertos.length === 0) {
    return false;
  }

  const diaSemana = getDiaSemanaFromDateKey(dateKey);
  return !diasAbertos.includes(diaSemana);
}

export function getAgendaDateState(
  dateKey: string,
  config: AgendaCalendarioConfig,
  hojeKey = toDateKeyBR(new Date()),
): Exclude<AgendaDateState, "selected"> {
  if (isDateKeyPast(dateKey, hojeKey)) {
    return "past";
  }

  if (isDateKeyBeyondLimit(dateKey, config.limiteMaximoDias, hojeKey)) {
    return "beyond_limit";
  }

  if (isDateKeyClosed(dateKey, config.diasAbertos)) {
    return "closed";
  }

  return "available";
}

export function isDateKeySelectable(
  dateKey: string,
  config: AgendaCalendarioConfig,
  hojeKey = toDateKeyBR(new Date()),
) {
  return getAgendaDateState(dateKey, config, hojeKey) === "available";
}

/** Navegação no calendário principal: permite dias passados, mantém limite futuro e piso mínimo. */
export function isDateKeyViewable(
  dateKey: string,
  config: AgendaCalendarioConfig,
  hojeKey = toDateKeyBR(new Date()),
  minDateKey?: string,
) {
  if (minDateKey && dateKey < minDateKey) {
    return false;
  }

  if (isDateKeyBeyondLimit(dateKey, config.limiteMaximoDias, hojeKey)) {
    return false;
  }

  if (isDateKeyPast(dateKey, hojeKey)) {
    return true;
  }

  return getAgendaDateState(dateKey, config, hojeKey) === "available";
}

export function getProximaDataSelecionavel(
  preferida: string,
  config: AgendaCalendarioConfig,
  hojeKey = toDateKeyBR(new Date()),
): string {
  if (isDateKeySelectable(preferida, config, hojeKey)) {
    return preferida;
  }

  if (isDateKeySelectable(hojeKey, config, hojeKey)) {
    return hojeKey;
  }

  const limiteDias = config.limiteMaximoDias > 0 ? config.limiteMaximoDias : 60;
  const inicio = parseDateKey(hojeKey);

  for (let offset = 1; offset <= limiteDias; offset++) {
    const candidata = new Date(inicio);
    candidata.setDate(candidata.getDate() + offset);
    const dateKey = toDateKeyBR(candidata);

    if (isDateKeySelectable(dateKey, config, hojeKey)) {
      return dateKey;
    }
  }

  return hojeKey;
}

export function getDateStateTooltip(
  state: Exclude<AgendaDateState, "selected">,
): string | undefined {
  switch (state) {
    case "past":
      return "Data passada";
    case "closed":
      return "Fechado";
    case "beyond_limit":
      return "Fora do limite de agendamento";
    default:
      return undefined;
  }
}
