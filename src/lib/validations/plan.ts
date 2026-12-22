import { PALETA_SLUGS, TEMA_SLUGS } from "@/lib/tenant-site-themes";
import { z } from "zod";

const temaSlugSchema = z.enum(TEMA_SLUGS);
const paletaSlugSchema = z.enum(PALETA_SLUGS);

export const planoSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres.")
    .max(100, "Nome deve ter no máximo 100 caracteres."),
  preco: z.coerce
    .number({ error: "Preço inválido." })
    .min(0, "Preço não pode ser negativo.")
    .max(999999.99, "Preço muito alto."),
  descricao: z
    .string()
    .trim()
    .min(1, "Descrição é obrigatória.")
    .max(1000, "Descrição deve ter no máximo 1000 caracteres."),
  maxUnidades: z.coerce
    .number({ error: "Limite de unidades inválido." })
    .int("Limite de unidades deve ser um número inteiro.")
    .min(1, "Mínimo de 1 unidade.")
    .max(100, "Máximo de 100 unidades."),
  temDominioCustom: z
    .union([z.literal("true"), z.literal("false")])
    .transform((value) => value === "true"),
  temCrmWhatsapp: z
    .union([z.literal("true"), z.literal("false")])
    .transform((value) => value === "true"),
  liberaChefes: z
    .union([z.literal("true"), z.literal("false")])
    .transform((value) => value === "true"),
  limiteUsoChefesUsd: z
    .union([z.literal(""), z.coerce.number({ error: "Limite inválido." }).min(0, "Limite não pode ser negativo.").max(99999999.99, "Limite muito alto.")])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v)),
  destaque: z
    .union([z.literal("true"), z.literal("false")])
    .transform((value) => value === "true"),
  oculto: z
    .union([z.literal("true"), z.literal("false")])
    .transform((value) => value === "true"),
  features: z
    .string()
    .trim()
    .max(2000, "Lista de features muito longa.")
    .optional()
    .transform((value) => value ?? ""),
  temasLiberados: z.array(temaSlugSchema).default([]),
  paletasLiberadas: z.array(paletaSlugSchema).default([]),
  precoPromocional: z
    .union([z.literal(""), z.coerce.number().min(0).max(999999.99)])
    .optional()
    .transform((v) => (v === "" || v == null ? null : v)),
  precoPromocionalInicio: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v : null)),
  precoPromocionalFim: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v : null)),
}).superRefine((data, ctx) => {
  const temAlgum =
    data.precoPromocional != null ||
    data.precoPromocionalInicio != null ||
    data.precoPromocionalFim != null;
  if (!temAlgum) return;
  if (
    data.precoPromocional == null ||
    !data.precoPromocionalInicio ||
    !data.precoPromocionalFim
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["precoPromocional"],
      message: "Informe valor e as duas datas da promoção.",
    });
    return;
  }
  const inicio = new Date(data.precoPromocionalInicio);
  const fim = new Date(data.precoPromocionalFim);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime()) || fim <= inicio) {
    ctx.addIssue({
      code: "custom",
      path: ["precoPromocionalFim"],
      message: "Fim da promoção deve ser depois do início.",
    });
  }
});
