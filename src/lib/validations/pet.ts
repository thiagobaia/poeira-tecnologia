import {
  PORTE_VALUES,
  SEXO_VALUES,
  TEMPERAMENTO_VALUES,
  parseDateInput,
} from "@/lib/petshop";
import { z } from "zod";

function emptyToNull(value: unknown) {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

const optionalText = (max: number) =>
  z.preprocess(
    emptyToNull,
    z.string().trim().max(max).nullable().optional(),
  );

const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(emptyToNull, z.enum(values).nullable().optional());

const optionalDate = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  return parseDateInput(value);
}, z.date().nullable().optional());

const optionalPeso = z.preprocess((value) => {
  if (value == null) return null;
  if (typeof value !== "string") return value;
  const trimmed = value.trim().replace(",", ".");
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : value;
}, z
  .number()
  .positive("Peso deve ser positivo.")
  .max(200, "Peso máximo é 200 kg.")
  .nullable()
  .optional());

const petFields = {
  clienteId: z.preprocess(emptyToNull, z.string().nullable().optional()),
  tutorNome: optionalText(100),
  tutorTelefone: optionalText(20),
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres.")
    .max(80, "Nome deve ter no máximo 80 caracteres."),
  raca: optionalText(80),
  porte: optionalEnum(PORTE_VALUES),
  peso: optionalPeso,
  nascimento: optionalDate,
  sexo: optionalEnum(SEXO_VALUES),
  temperamento: optionalEnum(TEMPERAMENTO_VALUES),
  alergias: optionalText(500),
  observacoes: optionalText(2000),
  removerFoto: z.boolean().optional(),
};

export const petSchema = z.object(petFields).superRefine((data, ctx) => {
  if (data.clienteId) return;
  if (!data.tutorNome || data.tutorNome.trim().length < 2) {
    ctx.addIssue({
      code: "custom",
      message: "Selecione um tutor ou cadastre um novo.",
      path: ["clienteId"],
    });
  }
  if (!data.tutorTelefone || data.tutorTelefone.replace(/\D/g, "").length < 8) {
    ctx.addIssue({
      code: "custom",
      message: "Informe o telefone do novo tutor.",
      path: ["tutorTelefone"],
    });
  }
});

export const petUpdateSchema = z.object({
  ...petFields,
  clienteId: z.string().trim().min(1, "Tutor é obrigatório."),
});

export const petRapidoSchema = z.object({
  clienteId: z.string().trim().min(1, "Tutor é obrigatório."),
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres.")
    .max(80, "Nome deve ter no máximo 80 caracteres."),
  raca: z
    .string()
    .trim()
    .min(2, "Informe a raça.")
    .max(80, "Raça deve ter no máximo 80 caracteres."),
  porte: z.enum(PORTE_VALUES, { error: "Informe o porte." }),
});

export const vacinaSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Nome da vacina é obrigatório.")
    .max(80, "Nome deve ter no máximo 80 caracteres."),
  dataAplicacao: z.preprocess((value) => {
    if (typeof value !== "string") return value;
    return parseDateInput(value);
  }, z.date({ error: "Data de aplicação inválida." })),
  proximaDose: optionalDate,
  veterinario: optionalText(100),
  observacoes: optionalText(500),
});

export function parsePetFormData(formData: FormData) {
  return {
    clienteId: formData.get("clienteId"),
    tutorNome: formData.get("tutorNome"),
    tutorTelefone: formData.get("tutorTelefone"),
    nome: formData.get("nome"),
    raca: formData.get("raca"),
    porte: formData.get("porte"),
    peso: formData.get("peso"),
    nascimento: formData.get("nascimento"),
    sexo: formData.get("sexo"),
    temperamento: formData.get("temperamento"),
    alergias: formData.get("alergias"),
    observacoes: formData.get("observacoes"),
    removerFoto: formData.get("removerFoto") === "true",
  };
}

export function parseVacinaFormData(formData: FormData) {
  return {
    nome: formData.get("nome"),
    dataAplicacao: formData.get("dataAplicacao"),
    proximaDose: formData.get("proximaDose"),
    veterinario: formData.get("veterinario"),
    observacoes: formData.get("observacoes"),
  };
}
