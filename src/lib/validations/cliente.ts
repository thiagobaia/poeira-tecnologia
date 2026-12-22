import { validarCpf } from "@/lib/cpf";
import { z } from "zod";

export const clienteSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres.")
    .max(100, "Nome deve ter no máximo 100 caracteres."),
  telefone: z
    .string()
    .trim()
    .min(8, "Telefone inválido.")
    .max(20, "Telefone muito longo."),
  cpf: z
    .string()
    .optional()
    .transform((value) => {
      if (!value) return null;
      const digits = value.replace(/\D/g, "");
      return digits.length > 0 ? digits : null;
    })
    .refine((value) => value === null || validarCpf(value), {
      message: "CPF inválido. Verifique os dígitos informados.",
    }),
  observacoes: z
    .string()
    .trim()
    .max(1000, "Observações devem ter no máximo 1000 caracteres.")
    .optional()
    .transform((value) => value || null),
});

export function parseClienteFormData(formData: FormData) {
  const observacoes = formData.get("observacoes");
  const cpf = formData.get("cpf");

  return {
    nome: formData.get("nome"),
    telefone: formData.get("telefone"),
    cpf: typeof cpf === "string" && cpf.trim() ? cpf : undefined,
    observacoes:
      typeof observacoes === "string" && observacoes.trim()
        ? observacoes
        : undefined,
  };
}
