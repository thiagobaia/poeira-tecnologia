import { z } from "zod";

export const avaliacaoSchema = z.object({
  autorNome: z
    .string()
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres.")
    .max(100, "Nome deve ter no máximo 100 caracteres."),
  nota: z.coerce
    .number({ error: "Nota inválida." })
    .int("Nota deve ser um número inteiro.")
    .min(1, "Nota mínima é 1.")
    .max(5, "Nota máxima é 5."),
  comentario: z
    .string()
    .trim()
    .min(3, "Comentário deve ter pelo menos 3 caracteres.")
    .max(1000, "Comentário deve ter no máximo 1000 caracteres."),
  clienteId: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export const avaliacaoRespostaSchema = z.object({
  resposta: z
    .string()
    .trim()
    .min(1, "Informe uma resposta.")
    .max(1000, "Resposta deve ter no máximo 1000 caracteres."),
});

export function parseAvaliacaoFormData(formData: FormData) {
  const clienteId = formData.get("clienteId");

  return {
    autorNome: formData.get("autorNome"),
    nota: formData.get("nota"),
    comentario: formData.get("comentario"),
    clienteId: typeof clienteId === "string" && clienteId ? clienteId : undefined,
  };
}

export function parseAvaliacaoRespostaFormData(formData: FormData) {
  return {
    resposta: formData.get("resposta"),
  };
}
