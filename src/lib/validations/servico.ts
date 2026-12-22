import { SERVICO_ICONS } from "@/lib/servico-icons";
import { z } from "zod";

const iconSlugs = SERVICO_ICONS.map((icon) => icon.slug);

export const servicoSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres.")
    .max(100, "Nome deve ter no máximo 100 caracteres."),
  descricao: z
    .string()
    .trim()
    .max(150, "Descrição deve ter no máximo 150 caracteres.")
    .optional()
    .transform((value) => value || undefined),
  categoria: z
    .string()
    .trim()
    .max(50, "Categoria deve ter no máximo 50 caracteres.")
    .optional()
    .transform((value) => value || undefined),
  iconeSlug: z
    .string()
    .optional()
    .transform((value) => value || undefined)
    .refine((value) => !value || iconSlugs.includes(value as (typeof iconSlugs)[number]), {
      message: "Ícone inválido.",
    }),
  servicosVinculados: z
    .array(z.string().min(1))
    .optional()
    .default([]),
  removerImagem: z.boolean(),
  duracaoMinutos: z.coerce
    .number({ error: "Duração inválida." })
    .int("Duração deve ser um número inteiro.")
    .min(5, "Duração mínima de 5 minutos.")
    .max(480, "Duração máxima de 8 horas."),
  preco: z.coerce
    .number({ error: "Preço inválido." })
    .min(0, "Preço não pode ser negativo.")
    .max(999999.99, "Preço muito alto."),
  comissaoFixaPlano: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : value),
    z.coerce
      .number({ error: "Comissão fixa inválida." })
      .min(0, "Comissão fixa não pode ser negativa.")
      .max(999999.99, "Comissão fixa muito alta.")
      .nullable(),
  ),
  ativo: z.boolean(),
  /** Hotel e creche. Ausente = não mexe. */
  tipo: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.enum(["PADRAO", "HOSPEDAGEM", "CRECHE"], { error: "Tipo inválido." }).optional(),
  ),
  /** Pets no mesmo horário (passeio em grupo). Ausente = não mexe. */
  capacidadePorHorario: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.coerce
      .number({ error: "Quantidade de pets inválida." })
      .int("Use um número inteiro.")
      .min(1, "Mínimo de 1 pet por horário.")
      .max(30, "Máximo de 30 pets por horário.")
      .optional(),
  ),
}).superRefine((data, ctx) => {
  if (data.categoria?.toLowerCase() === "combo" && data.servicosVinculados.length < 2) {
    ctx.addIssue({
      code: "custom",
      message: "Selecione pelo menos dois serviços para o combo.",
      path: ["servicosVinculados"],
    });
  }
});

export function parseServicoFormData(formData: FormData) {
  const vinculadosRaw = formData.get("servicosVinculados");
  const servicosVinculados =
    typeof vinculadosRaw === "string" && vinculadosRaw.trim()
      ? vinculadosRaw.split(",").map((id) => id.trim()).filter(Boolean)
      : [];

  return {
    nome: formData.get("nome"),
    descricao: formData.get("descricao"),
    categoria: formData.get("categoria"),
    iconeSlug: formData.get("iconeSlug"),
    servicosVinculados,
    removerImagem: formData.get("removerImagem") === "on",
    duracaoMinutos: formData.get("duracaoMinutos"),
    preco: formData.get("preco"),
    comissaoFixaPlano: formData.get("comissaoFixaPlano"),
    ativo: formData.get("ativo") === "on",
    capacidadePorHorario: formData.get("capacidadePorHorario"),
    tipo: formData.get("tipo"),
  };
}
