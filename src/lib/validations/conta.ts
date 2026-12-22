import { z } from "zod";

export const perfilUsuarioSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(1, "Nome é obrigatório.")
    .max(50, "Nome deve ter no máximo 50 caracteres."),
  sobrenome: z
    .string()
    .trim()
    .max(50, "Sobrenome deve ter no máximo 50 caracteres.")
    .optional()
    .transform((value) => value || null),
  telefone: z
    .string()
    .trim()
    .max(20, "Telefone muito longo.")
    .optional()
    .transform((value) => value || null),
});

export const alterarSenhaSchema = z
  .object({
    senhaAtual: z.string().min(1, "Informe a senha atual."),
    novaSenha: z
      .string()
      .min(8, "A nova senha deve ter pelo menos 8 caracteres."),
    confirmarNovaSenha: z.string().min(1, "Confirme a nova senha."),
  })
  .refine((data) => data.novaSenha === data.confirmarNovaSenha, {
    message: "As senhas não coincidem.",
    path: ["confirmarNovaSenha"],
  });

export const preferenciasUsuarioSchema = z.object({
  notificacoesEmail: z.boolean(),
});

export function parsePerfilUsuarioFormData(formData: FormData) {
  return {
    nome: formData.get("nome"),
    sobrenome: formData.get("sobrenome")?.toString() || undefined,
    telefone: formData.get("telefone")?.toString() || undefined,
  };
}

export function parseAlterarSenhaFormData(formData: FormData) {
  return {
    senhaAtual: formData.get("senhaAtual"),
    novaSenha: formData.get("novaSenha"),
    confirmarNovaSenha: formData.get("confirmarNovaSenha"),
  };
}

export function parsePreferenciasUsuarioFormData(formData: FormData) {
  return {
    notificacoesEmail: formData.get("notificacoesEmail") === "true",
  };
}
