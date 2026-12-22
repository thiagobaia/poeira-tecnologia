import type { RegrasAgendamento } from "@/lib/agenda-disponibilidade";
import {
  INTERVALO_RETORNO_DIAS_DEFAULT,
  isIntervaloRetornoDias,
} from "@/lib/petshop";
import { prisma } from "@/lib/prisma";
import { getUnidadeIdForCreate } from "@/lib/unidade-scope";

export type HorarioConfigData = {
  intervaloEntreAtendimentos: number;
  antecedenciaMinimaHoras: number;
  limiteMaximoDias: number;
  toleranciaAtrasoMinutos: number;
  duracaoMaximaMinutos: number;
  horarioAlmocoInicio: string | null;
  horarioAlmocoFim: string | null;
  horarioAlmocoAtivo: boolean;
  intervaloRetornoDias: number;
};

export const HORARIO_CONFIG_DEFAULTS: HorarioConfigData = {
  intervaloEntreAtendimentos: 0,
  antecedenciaMinimaHoras: 0,
  limiteMaximoDias: 60,
  toleranciaAtrasoMinutos: 0,
  duracaoMaximaMinutos: 120,
  horarioAlmocoInicio: null,
  horarioAlmocoFim: null,
  horarioAlmocoAtivo: false,
  intervaloRetornoDias: INTERVALO_RETORNO_DIAS_DEFAULT,
};

export async function getHorarioConfig(
  accountId: string,
): Promise<HorarioConfigData> {
  const unidadeId = await getUnidadeIdForCreate(accountId);
  if (!unidadeId) {
    return HORARIO_CONFIG_DEFAULTS;
  }

  const config = await prisma.horarioConfig.findUnique({
    where: { unidadeId },
  });

  if (!config) {
    return HORARIO_CONFIG_DEFAULTS;
  }

  return {
    intervaloEntreAtendimentos: config.intervaloEntreAtendimentos,
    antecedenciaMinimaHoras: config.antecedenciaMinimaHoras,
    limiteMaximoDias: config.limiteMaximoDias,
    toleranciaAtrasoMinutos: config.toleranciaAtrasoMinutos,
    duracaoMaximaMinutos: config.duracaoMaximaMinutos,
    horarioAlmocoInicio: config.horarioAlmocoInicio,
    horarioAlmocoFim: config.horarioAlmocoFim,
    horarioAlmocoAtivo: config.horarioAlmocoAtivo,
    intervaloRetornoDias: isIntervaloRetornoDias(config.intervaloRetornoDias)
      ? config.intervaloRetornoDias
      : INTERVALO_RETORNO_DIAS_DEFAULT,
  };
}

export function toRegrasAgendamento(config: HorarioConfigData): RegrasAgendamento {
  return {
    intervaloEntreAtendimentos: config.intervaloEntreAtendimentos,
    antecedenciaMinimaHoras: config.antecedenciaMinimaHoras,
    limiteMaximoDias: config.limiteMaximoDias,
    horarioAlmocoAtivo: config.horarioAlmocoAtivo,
    horarioAlmocoInicio: config.horarioAlmocoInicio,
    horarioAlmocoFim: config.horarioAlmocoFim,
  };
}

export function toRegrasAgendamentoProfissional(
  config: HorarioConfigData,
  profissional?: {
    almocoAtivo?: boolean;
    almocoInicio?: string | null;
    almocoFim?: string | null;
  } | null,
): RegrasAgendamento {
  const base = toRegrasAgendamento(config);

  if (
    profissional?.almocoAtivo &&
    profissional.almocoInicio &&
    profissional.almocoFim
  ) {
    return {
      ...base,
      horarioAlmocoAtivo: true,
      horarioAlmocoInicio: profissional.almocoInicio,
      horarioAlmocoFim: profissional.almocoFim,
    };
  }

  return base;
}
