import { DIA_SEMANA_LABELS } from "@/lib/dia-semana";
import { mensagensFuncionamento } from "@/lib/nicho-vocabulario";
import type { DiaSemana } from "@/generated/prisma/client";
import { dateToTimeString } from "@/lib/validations/profissional";

type HorarioFuncionamentoRef = {
  diaSemana: DiaSemana;
  horaInicio: Date;
  horaFim: Date;
};

export type HorarioDiaAtivo = {
  diaSemana: DiaSemana;
  ativo: boolean;
  horaInicio: string;
  horaFim: string;
};

export type HorarioFuncionamentoDia = {
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFim: string;
};

export function mapHorariosFuncionamentoPorDia(
  horarios: HorarioFuncionamentoRef[],
): Partial<Record<DiaSemana, HorarioFuncionamentoDia>> {
  const map: Partial<Record<DiaSemana, HorarioFuncionamentoDia>> = {};

  for (const horario of horarios) {
    map[horario.diaSemana] = {
      diaSemana: horario.diaSemana,
      horaInicio: dateToTimeString(horario.horaInicio),
      horaFim: dateToTimeString(horario.horaFim),
    };
  }

  return map;
}

export function validarHorariosContraFuncionamento(
  horarios: HorarioDiaAtivo[],
  horariosFuncionamento: HorarioFuncionamentoRef[],
  nicho?: string | null,
): { valido: true } | { valido: false; message: string } {
  const msgs = mensagensFuncionamento(nicho);
  for (const horario of horarios) {
    if (!horario.ativo) {
      continue;
    }

    const funcionamento = horariosFuncionamento.find(
      (item) => item.diaSemana === horario.diaSemana,
    );

    if (!funcionamento) {
      const dia = DIA_SEMANA_LABELS[horario.diaSemana].toLowerCase();
      return {
        valido: false,
        message: msgs.naoFuncionaNoDia(dia),
      };
    }

    const lojaInicio = dateToTimeString(funcionamento.horaInicio);
    const lojaFim = dateToTimeString(funcionamento.horaFim);

    if (horario.horaInicio < lojaInicio || horario.horaFim > lojaFim) {
      return {
        valido: false,
        message: msgs.dentroFuncionamento(lojaInicio, lojaFim),
      };
    }
  }

  return { valido: true };
}

export function validarAlmocoProfissional(
  almocoAtivo: boolean,
  almocoInicio: string | null | undefined,
  almocoFim: string | null | undefined,
  horariosAtivos: Array<{ horaInicio: string; horaFim: string }>,
): { valido: true } | { valido: false; message: string } {
  if (!almocoAtivo) {
    return { valido: true };
  }

  const inicio = almocoInicio?.trim() ?? "";
  const fim = almocoFim?.trim() ?? "";

  if (!inicio || !fim) {
    return {
      valido: false,
      message: "Informe o início e fim do horário de almoço do profissional.",
    };
  }

  if (inicio >= fim) {
    return {
      valido: false,
      message: "O horário de almoço deve terminar depois do início.",
    };
  }

  if (horariosAtivos.length === 0) {
    return {
      valido: false,
      message: "Defina pelo menos um dia de trabalho para configurar o almoço.",
    };
  }

  const cabeEmAlgumDia = horariosAtivos.some(
    (horario) => inicio >= horario.horaInicio && fim <= horario.horaFim,
  );

  if (!cabeEmAlgumDia) {
    return {
      valido: false,
      message:
        "O horário de almoço deve estar dentro da janela de trabalho do profissional em pelo menos um dia ativo.",
    };
  }

  return { valido: true };
}

export function detectarHorariosInconsistentes(
  horarios: HorarioDiaAtivo[],
  horariosFuncionamento: HorarioFuncionamentoRef[],
): DiaSemana[] {
  const inconsistentes: DiaSemana[] = [];

  for (const horario of horarios) {
    if (!horario.ativo) {
      continue;
    }

    const funcionamento = horariosFuncionamento.find(
      (item) => item.diaSemana === horario.diaSemana,
    );

    if (!funcionamento) {
      inconsistentes.push(horario.diaSemana);
      continue;
    }

    const lojaInicio = dateToTimeString(funcionamento.horaInicio);
    const lojaFim = dateToTimeString(funcionamento.horaFim);

    if (horario.horaInicio < lojaInicio || horario.horaFim > lojaFim) {
      inconsistentes.push(horario.diaSemana);
    }
  }

  return inconsistentes;
}
