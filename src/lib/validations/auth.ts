import {
  isSubSegmentoEstetica,
  isSubSegmentoPetshop,
  NICHO_VALUES,
} from "@/lib/nicho";
import { z } from "zod";

const aceiteTermosSchema = z.preprocess(
  (value) => (typeof value === "string" ? value : ""),
  z
    .string()
    .refine((value) => value === "on" || value === "true", {
      message: "Aceite os Termos de Uso e a Política de Privacidade.",
    }),
);

export const cadastroSchema = z.object({
  nomeCliente: z
    .string()
    .min(2, "Nome deve ter pelo menos 2 caracteres"),
  nome: z
    .string()
    .min(2, "Nome deve ter pelo menos 2 caracteres")
    .max(100, "Nome muito longo"),
  email: z.email("E-mail inválido"),
  senha: z
    .string()
    .min(8, "Senha deve ter pelo menos 8 caracteres")
    .max(72, "Senha muito longa"),
  subdominio: z
    .string()
    .min(3, "Subdomínio deve ter pelo menos 3 caracteres")
    .max(30, "Subdomínio muito longo")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use apenas letras minúsculas, números e hífens",
    ),
  nicho: z.enum(NICHO_VALUES, { error: "Selecione o tipo do seu negócio." }),
  subSegmento: z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    z.string().optional(),
  ),
  planId: z.string().optional(),
  aceitouTermos: aceiteTermosSchema,
}).superRefine((data, ctx) => {
  if (data.nicho === "PETSHOP" && !isSubSegmentoPetshop(data.subSegmento)) {
    ctx.addIssue({
      code: "custom",
      path: ["subSegmento"],
      message: "Selecione o tipo de negócio pet.",
    });
  }
  if (data.nicho === "ESTETICA" && !isSubSegmentoEstetica(data.subSegmento)) {
    ctx.addIssue({
      code: "custom",
      path: ["subSegmento"],
      message: "Selecione o tipo de negócio de estética.",
    });
  }
});

export const cadastroClienteSchema = z.object({
  nome: z
    .string()
    .min(2, "Nome deve ter pelo menos 2 caracteres")
    .max(100, "Nome muito longo"),
  email: z.email("E-mail inválido"),
  telefone: z
    .string()
    .trim()
    .min(8, "Telefone inválido.")
    .max(20, "Telefone muito longo."),
  senha: z
    .string()
    .min(8, "Senha deve ter pelo menos 8 caracteres")
    .max(72, "Senha muito longa"),
  aceitouTermos: aceiteTermosSchema,
});

export const loginSchema = z.object({
  email: z.email("E-mail inválido"),
  senha: z.string().min(1, "Informe sua senha"),
});

export const esqueciSenhaSchema = z.object({
  email: z.email("E-mail inválido"),
});

export const redefinirSenhaSchema = z
  .object({
    token: z.string().min(1, "Token inválido"),
    senha: z
      .string()
      .min(8, "Senha deve ter pelo menos 8 caracteres")
      .max(72, "Senha muito longa"),
    confirmarSenha: z.string().min(1, "Confirme sua senha"),
  })
  .refine((data) => data.senha === data.confirmarSenha, {
    message: "As senhas não coincidem",
    path: ["confirmarSenha"],
  });

export type CadastroInput = z.infer<typeof cadastroSchema>;
export type CadastroClienteInput = z.infer<typeof cadastroClienteSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
