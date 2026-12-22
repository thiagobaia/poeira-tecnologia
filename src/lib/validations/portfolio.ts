import { z } from "zod";

const optionalId = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

export const portfolioItemSchema = z.object({
  titulo: z
    .string()
    .trim()
    .max(80, "Título deve ter no máximo 80 caracteres.")
    .optional()
    .transform((value) => value || undefined),
  descricao: z
    .string()
    .trim()
    .max(280, "Descrição deve ter no máximo 280 caracteres.")
    .optional()
    .transform((value) => value || undefined),
  servicoId: optionalId,
  profissionalId: optionalId,
  clienteId: optionalId,
  atendimentoId: optionalId,
  publicoOnePage: z.boolean().default(false),
  destaque: z.boolean().default(false),
});

export type PortfolioItemInput = z.infer<typeof portfolioItemSchema>;

export function parsePortfolioFormData(formData: FormData): Record<string, unknown> {
  return {
    titulo: formData.get("titulo") ?? "",
    descricao: formData.get("descricao") ?? "",
    servicoId: formData.get("servicoId") ?? "",
    profissionalId: formData.get("profissionalId") ?? "",
    clienteId: formData.get("clienteId") ?? "",
    atendimentoId: formData.get("atendimentoId") ?? "",
    publicoOnePage: formData.get("publicoOnePage") === "on" || formData.get("publicoOnePage") === "true",
    destaque: formData.get("destaque") === "on" || formData.get("destaque") === "true",
  };
}
