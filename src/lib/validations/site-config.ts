import { z } from "zod";

const optionalHeroLine = z
  .string()
  .trim()
  .max(80, "Deve ter no máximo 80 caracteres.");

export const siteConfigSchema = z.object({
  heroLinha1: optionalHeroLine,
  heroLinha2: optionalHeroLine,
  heroLinha3: optionalHeroLine,
  heroTextoApoio: z
    .string()
    .trim()
    .max(300, "Texto de apoio deve ter no máximo 300 caracteres."),
  heroProvaSocial: z
    .string()
    .trim()
    .max(80, "Prova social deve ter no máximo 80 caracteres."),
  heroTransicaoSegundos: z.coerce
    .number({ error: "Informe o tempo de transição." })
    .int("Use um número inteiro.")
    .min(2, "Mínimo de 2 segundos.")
    .max(60, "Máximo de 60 segundos."),
  heroUsarFundosNicho: z
    .union([z.literal("true"), z.literal("false"), z.literal(""), z.boolean()])
    .optional()
    .transform((value) => value === true || value === "true"),
  removerLogoTextoBranco: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
  removerLogoTextoPreto: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
  removerIconeAzul: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
  removerIconeBranco: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
  removerIconePreto: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
  removerFavicon: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
  removerFundoBarbearia: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
  removerFundoAcademia: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
  removerFundoPetshop: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
  removerFundoEstetica: z
    .union([z.literal("true"), z.literal("false"), z.literal("")])
    .optional()
    .transform((value) => value === "true"),
});

export type SiteConfigInput = z.infer<typeof siteConfigSchema>;
