import { DIAS_SEMANA } from "@/lib/dia-semana";
import type { DiaSemana } from "@/generated/prisma/client";
import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const horarioDiaSchema = z
  .object({
    diaSemana: z.enum(DIAS_SEMANA),
    ativo: z.boolean(),
    horaInicio: z.string().trim(),
    horaFim: z.string().trim(),
  })
  .superRefine((horario, ctx) => {
    if (!horario.ativo) {
      return;
    }

    if (!timeRegex.test(horario.horaInicio)) {
      ctx.addIssue({
        code: "custom",
        message: "Horário de início inválido.",
        path: ["horaInicio"],
      });
    }

    if (!timeRegex.test(horario.horaFim)) {
      ctx.addIssue({
        code: "custom",
        message: "Horário de fim inválido.",
        path: ["horaFim"],
      });
    }

    if (
      timeRegex.test(horario.horaInicio) &&
      timeRegex.test(horario.horaFim) &&
      horario.horaInicio >= horario.horaFim
    ) {
      ctx.addIssue({
        code: "custom",
        message: "O horário de fim deve ser depois do início.",
        path: ["horaFim"],
      });
    }
  });

export const horariosFuncionamentoSchema = z.array(horarioDiaSchema);

export const profissionalSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres.")
    .max(100, "Nome deve ter no máximo 100 caracteres."),
  especialidade: z
    .string()
    .trim()
    .min(2, "Especialidade deve ter pelo menos 2 caracteres.")
    .max(200, "Especialidade deve ter no máximo 200 caracteres."),
  ativo: z.boolean(),
  removerFoto: z.boolean(),
  almocoAtivo: z.boolean(),
  almocoInicio: z.string().trim(),
  almocoFim: z.string().trim(),
  percentualComissao: z.preprocess(
    (value) => {
      const trimmed = String(value ?? "").trim();
      return trimmed === "" ? null : trimmed.replace(",", ".");
    },
    z.union([
      z.null(),
      z.coerce
        .number({ error: "Percentual de comissão inválido." })
        .min(0, "Percentual não pode ser negativo.")
        .max(100, "Percentual máximo é 100%."),
    ]),
  ),
  horarios: z.array(horarioDiaSchema),
  segueHorarioUnidade: z.boolean(),
  tipoPrestador: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = String(value ?? "").trim();
      return trimmed.length > 0 ? trimmed : null;
    }),
  cpf: z
    .string()
    .optional()
    .transform((value) => {
      if (!value) return null;
      const digits = value.replace(/\D/g, "");
      return digits.length > 0 ? digits : null;
    }),
  cnpj: z
    .string()
    .optional()
    .transform((value) => {
      if (!value) return null;
      const digits = value.replace(/\D/g, "");
      return digits.length > 0 ? digits : null;
    }),
});

export type ProfissionalFormData = z.infer<typeof profissionalSchema>;

export function parseHorariosFromFormData(formData: FormData) {
  return DIAS_SEMANA.map((dia) => ({
    diaSemana: dia as DiaSemana,
    ativo: formData.get(`horario_${dia}_ativo`) === "on",
    horaInicio: String(formData.get(`horario_${dia}_inicio`) ?? ""),
    horaFim: String(formData.get(`horario_${dia}_fim`) ?? ""),
  }));
}

export function parseProfissionalFormData(formData: FormData) {
  return {
    nome: formData.get("nome"),
    especialidade: formData.get("especialidade"),
    ativo: formData.get("ativo") === "on",
    removerFoto: formData.get("removerFoto") === "true",
    almocoAtivo: formData.get("almocoAtivo") === "true",
    almocoInicio: formData.get("almocoInicio") ?? "",
    almocoFim: formData.get("almocoFim") ?? "",
    percentualComissao: formData.get("percentualComissao"),
    tipoPrestador: formData.get("tipoPrestador"),
    cpf: formData.get("cpf"),
    cnpj: formData.get("cnpj"),
    horarios: parseHorariosFromFormData(formData),
    segueHorarioUnidade: formData.get("segueHorarioUnidade") === "true",
  };
}

export function timeStringToDate(time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date(0);
  date.setUTCHours(hours, minutes, 0, 0);
  return date;
}

export function dateToTimeString(date: Date): string {
  const hours = date.getUTCHours().toString().padStart(2, "0");
  const minutes = date.getUTCMinutes().toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}
