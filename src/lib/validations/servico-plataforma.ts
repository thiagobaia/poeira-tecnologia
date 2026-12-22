import { z } from "zod";
import { CONTRATO_SERVICO_STATUS, CONTRATO_SERVICO_TIPOS } from "@/lib/servicos-plataforma";

export function slugifyServicoPlataforma(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export const servicoPlataformaSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres.")
    .max(120, "Nome deve ter no máximo 120 caracteres."),
  slug: z
    .string()
    .trim()
    .min(2, "Slug deve ter pelo menos 2 caracteres.")
    .max(140, "Slug muito longo.")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use apenas letras minúsculas, números e hífen."),
  descricao: z
    .string()
    .trim()
    .min(10, "Descrição deve ter pelo menos 10 caracteres.")
    .max(20000, "Descrição muito longa."),
  descricaoCurta: z
    .string()
    .trim()
    .max(280, "Descrição curta deve ter no máximo 280 caracteres.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  icone: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  imagemCapa: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  casesExemplos: z
    .string()
    .trim()
    .max(20000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  faqsTexto: z
    .string()
    .optional()
    .transform((v) => v ?? ""),
  ativo: z
    .union([z.literal("true"), z.literal("false")])
    .transform((value) => value === "true"),
  destaque: z
    .union([z.literal("true"), z.literal("false")])
    .transform((value) => value === "true"),
  ordem: z.coerce.number().int().min(0).max(9999),
});

export function parseFaqsTexto(texto: string) {
  const blocos = texto.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const faqs: { pergunta: string; resposta: string }[] = [];
  for (const bloco of blocos) {
    const [p, ...rest] = bloco.split("\n");
    const pergunta = (p ?? "").trim();
    const resposta = rest.join("\n").trim();
    if (pergunta && resposta) faqs.push({ pergunta, resposta });
  }
  return faqs;
}

/** Texto livre de formulário público: sem tags HTML nem caracteres de controle. */
function textoLimpo(v: string): string {
  return v
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

export const leadServicoSchema = z.object({
  /** Vazio = pedido geral (ainda não sabe qual serviço). */
  servicoId: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  nome: z
    .string()
    .transform(textoLimpo)
    .pipe(z.string().min(2, "Informe seu nome.").max(80, "Nome muito longo.")),
  email: z.string().trim().toLowerCase().email("E-mail inválido.").max(160),
  telefone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((v) => (v ? v.replace(/[^\d+()\s-]/g, "") : ""))
    .transform((v) => (v.replace(/\D/g, "").length >= 10 ? v : null)),
  mensagem: z
    .string()
    .transform(textoLimpo)
    .pipe(
      z
        .string()
        .min(10, "Conte um pouco mais (pelo menos 10 letras).")
        .max(2000, "Mensagem muito longa: resuma em até 2000 caracteres."),
    ),
  /** Prazo pedido pelo cliente (lista fixa da Central; vazio no site). */
  prazo: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const contratoServicoSchema = z
  .object({
    servicoId: z.string().trim().min(1, "Selecione o serviço."),
    accountId: z.string().trim().optional(),
    novoClienteNome: z
      .string()
      .trim()
      .max(100, "Nome muito longo.")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
    novoClienteEmail: z
      .string()
      .trim()
      .toLowerCase()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined))
      .refine((v) => v === undefined || z.email().safeParse(v).success, {
        message: "E-mail inválido.",
      }),
    novoClienteTelefone: z
      .string()
      .trim()
      .max(20, "Telefone muito longo.")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
    tipo: z.enum(CONTRATO_SERVICO_TIPOS),
    valor: z.coerce
      .number({ error: "Valor inválido." })
      .min(0.01, "Informe um valor maior que zero.")
      .max(999999.99),
    descricao: z
      .string()
      .trim()
      .max(4000)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    enviarEmail: z
      .union([z.literal("true"), z.literal("false"), z.literal("on"), z.literal("")])
      .optional()
      .transform((v) => v === "true" || v === "on"),
  })
  .refine(
    (data) =>
      Boolean(data.accountId && data.accountId.length > 0) ||
      Boolean(data.novoClienteNome && data.novoClienteEmail),
    {
      message: "Selecione um cliente existente ou informe nome e e-mail do novo cliente.",
      path: ["accountId"],
    },
  );

export const statusContratoSchema = z.enum(CONTRATO_SERVICO_STATUS);
