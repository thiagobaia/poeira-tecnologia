import {
  addMinutes,
  combineDateAndTimeBR,
  getDiaSemanaFromDateKey,
  intervalsOverlap,
  parseDateKey,
  toDateKeyBR,
} from "@/lib/agenda-date";
import type { HorarioConfigData } from "@/lib/horario-config";
import { mensagensFuncionamento } from "@/lib/nicho-vocabulario";
import { dateToTimeString } from "@/lib/validations/profissional";
import type { DiaSemana } from "@/generated/prisma/client";

type HorarioFuncionamentoInput = {
  diaSemana: DiaSemana;
  horaInicio: Date;
  horaFim: Date;
};

export function validarRegrasFuncionamentoAgendamento(params: {
  dateKey: string;
  horaInicio: string;
  duracaoMinutos: number;
  horariosFuncionamento: HorarioFuncionamentoInput[];
  horarioConfig: HorarioConfigData;
  profissionalAlmoco?: {
    almocoAtivo: boolean;
    almocoInicio: string | null;
    almocoFim: string | null;
  };
  nicho?: string | null;
}): { valido: true } | { valido: false; message: string } {
  const {
    dateKey,
    horaInicio,
    duracaoMinutos,
    horariosFuncionamento,
    horarioConfig,
    profissionalAlmoco,
    nicho,
  } = params;
  const msgs = mensagensFuncionamento(nicho);

  const diaSemana = getDiaSemanaFromDateKey(dateKey);
  const horarioDia = horariosFuncionamento.find(
    (item) => item.diaSemana === diaSemana,
  );

  if (!horarioDia) {
    return {
      valido: false,
      message: msgs.naoFuncionaNesteDia,
    };
  }

  const dataHoraInicio = combineDateAndTimeBR(dateKey, horaInicio);
  const dataHoraFim = addMinutes(dataHoraInicio, duracaoMinutos);
  const lojaInicio = combineDateAndTimeBR(
    dateKey,
    dateToTimeString(horarioDia.horaInicio),
  );
  const lojaFim = combineDateAndTimeBR(
    dateKey,
    dateToTimeString(horarioDia.horaFim),
  );

  if (dataHoraInicio < lojaInicio || dataHoraFim > lojaFim) {
    const inicioLabel = dateToTimeString(horarioDia.horaInicio);
    const fimLabel = dateToTimeString(horarioDia.horaFim);
    return {
      valido: false,
      message: `Fora do horário de funcionamento (${inicioLabel}–${fimLabel}).`,
    };
  }

  const almocoAtivo =
    profissionalAlmoco?.almocoAtivo &&
    profissionalAlmoco.almocoInicio &&
    profissionalAlmoco.almocoFim
      ? true
      : horarioConfig.horarioAlmocoAtivo;
  const almocoInicio =
    profissionalAlmoco?.almocoAtivo &&
    profissionalAlmoco.almocoInicio &&
    profissionalAlmoco.almocoFim
      ? profissionalAlmoco.almocoInicio
      : horarioConfig.horarioAlmocoInicio;
  const almocoFim =
    profissionalAlmoco?.almocoAtivo &&
    profissionalAlmoco.almocoInicio &&
    profissionalAlmoco.almocoFim
      ? profissionalAlmoco.almocoFim
      : horarioConfig.horarioAlmocoFim;

  if (almocoAtivo && almocoInicio && almocoFim) {
    const lunchStart = combineDateAndTimeBR(dateKey, almocoInicio);
    const lunchEnd = combineDateAndTimeBR(dateKey, almocoFim);

    if (intervalsOverlap(dataHoraInicio, dataHoraFim, lunchStart, lunchEnd)) {
      return {
        valido: false,
        message: "Este horário está dentro do intervalo de almoço.",
      };
    }
  }

  const antecedenciaHoras = horarioConfig.antecedenciaMinimaHoras;
  if (antecedenciaHoras > 0) {
    const minimo = addMinutes(new Date(), antecedenciaHoras * 60);
    if (dataHoraInicio < minimo) {
      return {
        valido: false,
        message: `É necessário agendar com pelo menos ${antecedenciaHoras} horas de antecedência.`,
      };
    }
  }

  const limiteDias = horarioConfig.limiteMaximoDias;
  if (limiteDias > 0) {
    const hoje = parseDateKey(toDateKeyBR(new Date()));
    const limite = new Date(hoje);
    limite.setDate(limite.getDate() + limiteDias);

    if (parseDateKey(dateKey) > limite) {
      return {
        valido: false,
        message: `Não é possível agendar com mais de ${limiteDias} dias de antecedência.`,
      };
    }
  }

  return { valido: true };
}

export function validarDataHoraAgendamento(
  dateKey: string,
  horaInicio: string,
): { valido: true } | { valido: false; message: string } {
  const hojeKey = toDateKeyBR(new Date());

  if (dateKey < hojeKey) {
    return {
      valido: false,
      message: "Não é possível agendar em uma data que já passou.",
    };
  }

  if (dateKey === hojeKey) {
    const dataHoraInicio = combineDateAndTimeBR(dateKey, horaInicio);
    if (dataHoraInicio < new Date()) {
      return {
        valido: false,
        message: "Este horário já passou. Escolha um horário futuro.",
      };
    }
  }

  return { valido: true };
}
