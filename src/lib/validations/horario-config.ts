import { INTERVALO_RETORNO_DIAS_VALUES } from "@/lib/petshop";
import { z } from "zod";

const HORA_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const INTERVALO_ATENDIMENTO_OPCOES = [0, 5, 10, 15, 30] as const;
export const ANTECEDENCIA_MINIMA_OPCOES = [0, 1, 2, 4, 8, 12, 24, 48] as const;
export const LIMITE_MAXIMO_DIAS_OPCOES = [15, 30, 60, 90, 0] as const;
export const TOLERANCIA_ATRASO_OPCOES = [0, 5, 10, 15] as const;
export const DURACAO_MAXIMA_OPCOES = [30, 60, 90, 120, 150, 180, 240, 0] as const;

export const horarioConfigSchema = z
  .object({
    intervaloEntreAtendimentos: z.coerce
      .number()
      .refine(
        (value) =>
          (INTERVALO_ATENDIMENTO_OPCOES as readonly number[]).includes(value),
        "Intervalo inválido.",
      ),
    antecedenciaMinimaHoras: z.coerce
      .number()
      .refine(
        (value) =>
          (ANTECEDENCIA_MINIMA_OPCOES as readonly number[]).includes(value),
        "Antecedência inválida.",
      ),
    limiteMaximoDias: z.coerce
      .number()
      .refine(
        (value) =>
          (LIMITE_MAXIMO_DIAS_OPCOES as readonly number[]).includes(value),
        "Limite máximo inválido.",
      ),
    toleranciaAtrasoMinutos: z.coerce
      .number()
      .refine(
        (value) =>
          (TOLERANCIA_ATRASO_OPCOES as readonly number[]).includes(value),
        "Tolerância inválida.",
      ),
    duracaoMaximaMinutos: z.coerce
      .number()
      .refine(
        (value) =>
          (DURACAO_MAXIMA_OPCOES as readonly number[]).includes(value),
        "Duração máxima inválida.",
      ),
    horarioAlmocoAtivo: z.boolean(),
    intervaloRetornoDias: z.preprocess((value) => {
      if (value == null || value === "") return undefined;
      return value;
    }, z.coerce
      .number()
      .refine(
        (value) =>
          (INTERVALO_RETORNO_DIAS_VALUES as readonly number[]).includes(value),
        "Intervalo de retorno inválido.",
      )
      .optional()),
    horarioAlmocoInicio: z
      .string()
      .trim()
      .nullable()
      .transform((value) => value || null),
    horarioAlmocoFim: z
      .string()
      .trim()
      .nullable()
      .transform((value) => value || null),
  })
  .superRefine((data, ctx) => {
    if (!data.horarioAlmocoAtivo) {
      return;
    }

    if (!data.horarioAlmocoInicio || !HORA_REGEX.test(data.horarioAlmocoInicio)) {
      ctx.addIssue({
        code: "custom",
        message: "Informe o horário de início do almoço.",
        path: ["horarioAlmocoInicio"],
      });
    }

    if (!data.horarioAlmocoFim || !HORA_REGEX.test(data.horarioAlmocoFim)) {
      ctx.addIssue({
        code: "custom",
        message: "Informe o horário de fim do almoço.",
        path: ["horarioAlmocoFim"],
      });
    }

    if (
      data.horarioAlmocoInicio &&
      data.horarioAlmocoFim &&
      data.horarioAlmocoInicio >= data.horarioAlmocoFim
    ) {
      ctx.addIssue({
        code: "custom",
        message: "O fim do almoço deve ser depois do início.",
        path: ["horarioAlmocoFim"],
      });
    }
  });

export function parseHorarioConfigFormData(formData: FormData) {
  return {
    intervaloEntreAtendimentos: formData.get("intervaloEntreAtendimentos"),
    antecedenciaMinimaHoras: formData.get("antecedenciaMinimaHoras"),
    limiteMaximoDias: formData.get("limiteMaximoDias"),
    toleranciaAtrasoMinutos: formData.get("toleranciaAtrasoMinutos"),
    duracaoMaximaMinutos: formData.get("duracaoMaximaMinutos"),
    horarioAlmocoAtivo: formData.get("horarioAlmocoAtivo") === "true",
    horarioAlmocoInicio: formData.get("horarioAlmocoInicio")?.toString() ?? null,
    horarioAlmocoFim: formData.get("horarioAlmocoFim")?.toString() ?? null,
    intervaloRetornoDias: formData.get("intervaloRetornoDias") || undefined,
  };
}
