import {
  addMinutes,
  combineDateAndTimeBR,
  endOfDayBR,
  getDiaSemanaFromDateKey,
  intervalsOverlap,
  parseDateKey,
  startOfDayBR,
  toDateKeyBR,
} from "@/lib/agenda-date";
import { mensagensFuncionamento } from "@/lib/nicho-vocabulario";
import { dateToTimeString } from "@/lib/validations/profissional";
import type { DiaSemana, StatusAgendamento } from "@/generated/prisma/client";
import { isStatusBloqueante } from "@/lib/agenda-status";

const SLOT_STEP_MINUTES = 15;

export type SlotAgendamento = {
  hora: string;
  disponivel: boolean;
  motivo?: string;
  ocupacao?: { atual: number; max: number };
};

export type RegrasAgendamento = {
  intervaloEntreAtendimentos?: number;
  antecedenciaMinimaHoras?: number;
  limiteMaximoDias?: number;
  horarioAlmocoAtivo?: boolean;
  horarioAlmocoInicio?: string | null;
  horarioAlmocoFim?: string | null;
  capacidadeSlot?: number;
  /**
   * Passeio em grupo: serviço do turno. Com ele, o horário só aceita mais
   * pets se tudo o que ocupa o profissional ali é o mesmo turno (mesmo
   * serviço e mesmo início); qualquer outro atendimento bloqueia.
   */
  turnoServicoId?: string;
};

type HorarioTrabalhoInput = {
  diaSemana: DiaSemana;
  horaInicio: Date;
  horaFim: Date;
};

type BloqueioInput = {
  dataInicio: Date;
  dataFim: Date;
};

type AgendamentoOcupado = {
  id: string;
  dataHoraInicio: Date;
  dataHoraFim: Date;
  status: string;
  servicoId?: string | null;
};

/**
 * Horário que vale para o profissional: o da unidade enquanto ele segue o
 * funcionamento, ou o próprio depois que o dono definiu um. Sem funcionamento
 * salvo, quem segue a unidade fica sem horário (sem agendamento).
 */
export function horariosEfetivosProfissional<T extends HorarioTrabalhoInput>(
  profissional: { segueHorarioUnidade: boolean; horariosTrabalho: T[] },
  horariosFuncionamento: HorarioTrabalhoInput[],
): HorarioTrabalhoInput[] {
  return profissional.segueHorarioUnidade
    ? horariosFuncionamento
    : profissional.horariosTrabalho;
}

function timeOnDate(dateKey: string, time: string) {
  return combineDateAndTimeBR(dateKey, time);
}

function getWorkWindow(
  dateKey: string,
  horarios: HorarioTrabalhoInput[],
): { inicio: Date; fim: Date } | null {
  if (horarios.length === 0) {
    return null;
  }

  const diaSemana = getDiaSemanaFromDateKey(dateKey);
  const horario = horarios.find((item) => item.diaSemana === diaSemana);

  if (!horario) {
    return null;
  }

  const inicioStr = dateToTimeString(horario.horaInicio);
  const fimStr = dateToTimeString(horario.horaFim);

  return {
    inicio: timeOnDate(dateKey, inicioStr),
    fim: timeOnDate(dateKey, fimStr),
  };
}

function intersectWorkWindows(
  primeira: { inicio: Date; fim: Date } | null,
  segunda: { inicio: Date; fim: Date } | null,
  segundaObrigatoria: boolean,
): { inicio: Date; fim: Date } | null {
  if (!primeira) {
    return null;
  }

  if (!segunda) {
    return segundaObrigatoria ? null : primeira;
  }

  const inicio = primeira.inicio > segunda.inicio ? primeira.inicio : segunda.inicio;
  const fim = primeira.fim < segunda.fim ? primeira.fim : segunda.fim;

  if (inicio >= fim) {
    return null;
  }

  return { inicio, fim };
}

function isBlocked(
  slotStart: Date,
  slotEnd: Date,
  bloqueios: BloqueioInput[],
) {
  return bloqueios.some((bloqueio) =>
    intervalsOverlap(slotStart, slotEnd, bloqueio.dataInicio, bloqueio.dataFim),
  );
}

function countOccupancy(
  slotStart: Date,
  slotEnd: Date,
  agendamentos: AgendamentoOcupado[],
  excludeAgendamentoId?: string,
  intervaloEntreAtendimentos = 0,
  turnoServicoId?: string,
) {
  let total = 0;
  for (const agendamento of agendamentos) {
    if (excludeAgendamentoId && agendamento.id === excludeAgendamentoId) {
      continue;
    }

    if (!isStatusBloqueante(agendamento.status as StatusAgendamento)) {
      continue;
    }

    const ocupadoFim =
      intervaloEntreAtendimentos > 0
        ? addMinutes(agendamento.dataHoraFim, intervaloEntreAtendimentos)
        : agendamento.dataHoraFim;

    if (
      intervalsOverlap(
        slotStart,
        slotEnd,
        agendamento.dataHoraInicio,
        ocupadoFim,
      )
    ) {
      if (
        turnoServicoId &&
        (agendamento.servicoId !== turnoServicoId ||
          agendamento.dataHoraInicio.getTime() !== slotStart.getTime())
      ) {
        // Outro atendimento (ou outro turno) no meio: horário fechado.
        return Number.POSITIVE_INFINITY;
      }
      total += 1;
    }
  }
  return total;
}

function isOccupied(
  slotStart: Date,
  slotEnd: Date,
  agendamentos: AgendamentoOcupado[],
  excludeAgendamentoId?: string,
  intervaloEntreAtendimentos = 0,
  capacidadeSlot = 1,
  turnoServicoId?: string,
) {
  const intervalo = capacidadeSlot > 1 ? 0 : intervaloEntreAtendimentos;
  return (
    countOccupancy(
      slotStart,
      slotEnd,
      agendamentos,
      excludeAgendamentoId,
      intervalo,
      capacidadeSlot > 1 ? turnoServicoId : undefined,
    ) >= capacidadeSlot
  );
}

function isBeyondBookingLimit(dateKey: string, limiteMaximoDias: number) {
  if (limiteMaximoDias <= 0) {
    return false;
  }

  const hoje = parseDateKey(toDateKeyBR(new Date()));
  const limite = new Date(hoje);
  limite.setDate(limite.getDate() + limiteMaximoDias);

  return parseDateKey(dateKey) > limite;
}

function isBeforeMinAdvance(slotStart: Date, antecedenciaMinimaHoras: number) {
  if (antecedenciaMinimaHoras <= 0) {
    return false;
  }

  const minimo = addMinutes(new Date(), antecedenciaMinimaHoras * 60);
  return slotStart < minimo;
}

function formatSlotTime(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function isPastSlot(dateKey: string, slotStart: Date) {
  const hojeKey = toDateKeyBR(new Date());
  if (dateKey !== hojeKey) {
    return false;
  }

  return slotStart < new Date();
}

function isLunchBlocked(
  dateKey: string,
  slotStart: Date,
  slotEnd: Date,
  regras: RegrasAgendamento,
) {
  if (
    !regras.horarioAlmocoAtivo ||
    !regras.horarioAlmocoInicio ||
    !regras.horarioAlmocoFim
  ) {
    return false;
  }

  const lunchStart = timeOnDate(dateKey, regras.horarioAlmocoInicio);
  const lunchEnd = timeOnDate(dateKey, regras.horarioAlmocoFim);

  return intervalsOverlap(slotStart, slotEnd, lunchStart, lunchEnd);
}

export function calcularHorariosDisponiveis(params: {
  dateKey: string;
  duracaoMinutos: number;
  horariosTrabalho: HorarioTrabalhoInput[];
  horariosFuncionamento?: HorarioTrabalhoInput[];
  bloqueios: BloqueioInput[];
  agendamentos: AgendamentoOcupado[];
  excludeAgendamentoId?: string;
  regras?: RegrasAgendamento;
}): string[] {
  const {
    dateKey,
    duracaoMinutos,
    horariosTrabalho,
    horariosFuncionamento = [],
    bloqueios,
    agendamentos,
    excludeAgendamentoId,
    regras = {},
  } = params;

  const limiteMaximoDias = regras.limiteMaximoDias ?? 0;
  if (isBeyondBookingLimit(dateKey, limiteMaximoDias)) {
    return [];
  }

  const profissionalWindow = getWorkWindow(dateKey, horariosTrabalho);
  const lojaWindow = getWorkWindow(dateKey, horariosFuncionamento);
  const workWindow = intersectWorkWindows(
    profissionalWindow,
    lojaWindow,
    horariosFuncionamento.length > 0,
  );

  if (!workWindow || duracaoMinutos <= 0) {
    return [];
  }

  const intervalo = regras.intervaloEntreAtendimentos ?? 0;
  const antecedencia = regras.antecedenciaMinimaHoras ?? 0;
  const slots: string[] = [];
  let cursor = workWindow.inicio;

  while (addMinutes(cursor, duracaoMinutos) <= workWindow.fim) {
    const slotEnd = addMinutes(cursor, duracaoMinutos);

    if (
      !isBeforeMinAdvance(cursor, antecedencia) &&
      !isLunchBlocked(dateKey, cursor, slotEnd, regras) &&
      !isBlocked(cursor, slotEnd, bloqueios) &&
      !isOccupied(
        cursor,
        slotEnd,
        agendamentos,
        excludeAgendamentoId,
        intervalo,
        regras.capacidadeSlot ?? 1,
        regras.turnoServicoId,
      )
    ) {
      slots.push(formatSlotTime(cursor));
    }

    cursor = addMinutes(cursor, SLOT_STEP_MINUTES);
  }

  return slots;
}

export function calcularTodosSlots(params: {
  dateKey: string;
  duracaoMinutos: number;
  horariosTrabalho: HorarioTrabalhoInput[];
  horariosFuncionamento?: HorarioTrabalhoInput[];
  bloqueios: BloqueioInput[];
  agendamentos: AgendamentoOcupado[];
  excludeAgendamentoId?: string;
  regras?: RegrasAgendamento;
}): SlotAgendamento[] {
  const {
    dateKey,
    duracaoMinutos,
    horariosTrabalho,
    horariosFuncionamento = [],
    bloqueios,
    agendamentos,
    excludeAgendamentoId,
    regras = {},
  } = params;

  const limiteMaximoDias = regras.limiteMaximoDias ?? 0;
  if (isBeyondBookingLimit(dateKey, limiteMaximoDias)) {
    return [];
  }

  const profissionalWindow = getWorkWindow(dateKey, horariosTrabalho);
  const lojaWindow = getWorkWindow(dateKey, horariosFuncionamento);
  const workWindow = intersectWorkWindows(
    profissionalWindow,
    lojaWindow,
    horariosFuncionamento.length > 0,
  );

  if (!workWindow || duracaoMinutos <= 0) {
    return [];
  }

  const intervalo = regras.intervaloEntreAtendimentos ?? 0;
  const antecedencia = regras.antecedenciaMinimaHoras ?? 0;
  const capacidadeSlot = regras.capacidadeSlot ?? 1;
  const slots: SlotAgendamento[] = [];
  let cursor = workWindow.inicio;

  while (addMinutes(cursor, duracaoMinutos) <= workWindow.fim) {
    const slotEnd = addMinutes(cursor, duracaoMinutos);
    const hora = formatSlotTime(cursor);
    const ocupacaoAtual = countOccupancy(
      cursor,
      slotEnd,
      agendamentos,
      excludeAgendamentoId,
      capacidadeSlot > 1 ? 0 : intervalo,
      capacidadeSlot > 1 ? regras.turnoServicoId : undefined,
    );

    const disponivel =
      !isPastSlot(dateKey, cursor) &&
      !isBeforeMinAdvance(cursor, antecedencia) &&
      !isLunchBlocked(dateKey, cursor, slotEnd, regras) &&
      !isBlocked(cursor, slotEnd, bloqueios) &&
      ocupacaoAtual < capacidadeSlot;

    if (disponivel) {
      slots.push({
        hora,
        disponivel: true,
        ocupacao:
          capacidadeSlot > 1
            ? { atual: ocupacaoAtual, max: capacidadeSlot }
            : undefined,
      });
    }

    cursor = addMinutes(cursor, SLOT_STEP_MINUTES);
  }

  return slots;
}

export function validarHorarioDisponivel(params: {
  dateKey: string;
  horaInicio: string;
  duracaoMinutos: number;
  horariosTrabalho: HorarioTrabalhoInput[];
  horariosFuncionamento?: HorarioTrabalhoInput[];
  bloqueios: BloqueioInput[];
  agendamentos: AgendamentoOcupado[];
  excludeAgendamentoId?: string;
  regras?: RegrasAgendamento;
  nicho?: string | null;
}): { disponivel: boolean; motivo?: string } {
  const regras = params.regras ?? {};
  const msgs = mensagensFuncionamento(params.nicho);
  const limiteMaximoDias = regras.limiteMaximoDias ?? 0;

  if (isBeyondBookingLimit(params.dateKey, limiteMaximoDias)) {
    return {
      disponivel: false,
      motivo: "Data além do limite permitido para agendamento.",
    };
  }

  const slotStart = timeOnDate(params.dateKey, params.horaInicio);
  const slotEnd = addMinutes(slotStart, params.duracaoMinutos);
  const horariosFuncionamento = params.horariosFuncionamento ?? [];
  const profissionalWindow = getWorkWindow(params.dateKey, params.horariosTrabalho);
  const lojaWindow = getWorkWindow(params.dateKey, horariosFuncionamento);
  const workWindow = intersectWorkWindows(
    profissionalWindow,
    lojaWindow,
    horariosFuncionamento.length > 0,
  );

  if (!workWindow) {
    if (horariosFuncionamento.length > 0 && !lojaWindow) {
      return {
        disponivel: false,
        motivo: msgs.fechadoNesteDia,
      };
    }

    return { disponivel: false, motivo: "Profissional não trabalha neste dia." };
  }

  if (slotStart < workWindow.inicio || slotEnd > workWindow.fim) {
    if (
      horariosFuncionamento.length > 0 &&
      lojaWindow &&
      (slotStart < lojaWindow.inicio || slotEnd > lojaWindow.fim)
    ) {
      return {
        disponivel: false,
        motivo: msgs.foraHorario,
      };
    }

    return {
      disponivel: false,
      motivo: "Horário fora do expediente do profissional.",
    };
  }

  if (isBeforeMinAdvance(slotStart, regras.antecedenciaMinimaHoras ?? 0)) {
    return {
      disponivel: false,
      motivo: "Antecedência mínima não atendida para este horário.",
    };
  }

  if (isLunchBlocked(params.dateKey, slotStart, slotEnd, regras)) {
    return { disponivel: false, motivo: "Horário bloqueado pelo período de almoço." };
  }

  if (isBlocked(slotStart, slotEnd, params.bloqueios)) {
    return { disponivel: false, motivo: "Horário bloqueado na agenda." };
  }

  if (
    isOccupied(
      slotStart,
      slotEnd,
      params.agendamentos,
      params.excludeAgendamentoId,
      regras.intervaloEntreAtendimentos ?? 0,
      regras.capacidadeSlot ?? 1,
      regras.turnoServicoId,
    )
  ) {
    return {
      disponivel: false,
      motivo:
        (regras.capacidadeSlot ?? 1) > 1
          ? "Esse passeio já está com todas as vagas preenchidas."
          : "Horário já ocupado por outro agendamento.",
    };
  }

  return { disponivel: true };
}

export function getMonthRange(year: number, month: number) {
  const startKey = `${year}-${month.toString().padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endKey = `${year}-${month.toString().padStart(2, "0")}-${lastDay.toString().padStart(2, "0")}`;
  return {
    inicio: startOfDayBR(startKey),
    fim: endOfDayBR(endKey),
  };
}

/**
 * Regras de turno pros serviços escolhidos: só um serviço com capacidade > 1
 * vira passeio em grupo; combinação de serviços segue um por horário.
 */
export function regrasTurno(
  servicos: Array<{ id: string; capacidadePorHorario?: number | null }>,
): Pick<RegrasAgendamento, "capacidadeSlot" | "turnoServicoId"> {
  const unico = servicos.length === 1 ? servicos[0] : null;
  const capacidade = unico?.capacidadePorHorario ?? 1;
  if (!unico || capacidade <= 1) return { capacidadeSlot: 1 };
  return { capacidadeSlot: capacidade, turnoServicoId: unico.id };
}
