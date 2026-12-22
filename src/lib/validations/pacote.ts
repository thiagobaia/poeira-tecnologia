import { TEMA_SLUGS, PALETA_SLUGS } from "@/lib/tenant-site-themes";
import { z } from "zod";

export const TIPO_PACOTE_VALUES = [
  "TEMAS",
  "PALETAS",
  "UNIDADES",
  "DOMINIO",
] as const;

export type TipoPacoteValue = (typeof TIPO_PACOTE_VALUES)[number];

const conteudoTemasSchema = z.object({
  temas: z
    .array(z.enum(TEMA_SLUGS))
    .min(1, "Selecione pelo menos um tema."),
});

const conteudoPaletasSchema = z.object({
  paletas: z
    .array(z.enum(PALETA_SLUGS))
    .min(1, "Selecione pelo menos uma paleta."),
});

const conteudoUnidadesSchema = z.object({
  unidadesExtras: z.coerce
    .number({ error: "Quantidade inválida." })
    .int("Deve ser um número inteiro.")
    .min(1, "Mínimo de 1 unidade extra.")
    .max(100, "Máximo de 100 unidades extras."),
});

const conteudoDominioSchema = z.object({
  liberado: z.literal(true),
});

export const pacoteSchema = z
  .object({
    nome: z
      .string()
      .trim()
      .min(2, "Nome deve ter pelo menos 2 caracteres.")
      .max(100, "Nome deve ter no máximo 100 caracteres."),
    descricao: z
      .string()
      .trim()
      .max(1000, "Descrição deve ter no máximo 1000 caracteres.")
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    tipo: z.enum(TIPO_PACOTE_VALUES, {
      error: "Selecione um tipo de pacote.",
    }),
    preco: z.coerce
      .number({ error: "Preço inválido." })
      .min(0, "Preço não pode ser negativo.")
      .max(999999.99, "Preço muito alto."),
    ativo: z
      .union([z.literal("true"), z.literal("false")])
      .transform((value) => value === "true"),
    conteudoRaw: z.string().optional(),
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
  })
  .superRefine((data, ctx) => {
    const temPromo =
      data.precoPromocional != null ||
      data.precoPromocionalInicio != null ||
      data.precoPromocionalFim != null;
    if (temPromo) {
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
      } else {
        const inicio = new Date(data.precoPromocionalInicio);
        const fim = new Date(data.precoPromocionalFim);
        if (
          Number.isNaN(inicio.getTime()) ||
          Number.isNaN(fim.getTime()) ||
          fim <= inicio
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["precoPromocionalFim"],
            message: "Fim da promoção deve ser depois do início.",
          });
        }
      }
    }

    let parsed: unknown = {};
    try {
      parsed = data.conteudoRaw ? JSON.parse(data.conteudoRaw) : {};
    } catch {
      ctx.addIssue({
        code: "custom",
        path: ["conteudo"],
        message: "Conteúdo inválido.",
      });
      return;
    }

    if (data.tipo === "TEMAS") {
      const result = conteudoTemasSchema.safeParse(parsed);
      if (!result.success) {
        ctx.addIssue({
          code: "custom",
          path: ["conteudo"],
          message: result.error.issues[0]?.message ?? "Selecione os temas.",
        });
      }
      return;
    }

    if (data.tipo === "PALETAS") {
      const result = conteudoPaletasSchema.safeParse(parsed);
      if (!result.success) {
        ctx.addIssue({
          code: "custom",
          path: ["conteudo"],
          message: result.error.issues[0]?.message ?? "Selecione as paletas.",
        });
      }
      return;
    }

    if (data.tipo === "UNIDADES") {
      const result = conteudoUnidadesSchema.safeParse(parsed);
      if (!result.success) {
        ctx.addIssue({
          code: "custom",
          path: ["conteudo"],
          message:
            result.error.issues[0]?.message ?? "Informe as unidades extras.",
        });
      }
      return;
    }

    if (data.tipo === "DOMINIO") {
      const result = conteudoDominioSchema.safeParse(parsed);
      if (!result.success) {
        ctx.addIssue({
          code: "custom",
          path: ["conteudo"],
          message: "Ative a liberação de domínio.",
        });
      }
    }
  })
  .transform((data) => {
    const parsed = JSON.parse(data.conteudoRaw ?? "{}") as Record<
      string,
      unknown
    >;

    let conteudo: Record<string, unknown>;
    if (data.tipo === "TEMAS") {
      conteudo = { temas: parsed.temas };
    } else if (data.tipo === "PALETAS") {
      conteudo = { paletas: parsed.paletas };
    } else if (data.tipo === "UNIDADES") {
      conteudo = { unidadesExtras: Number(parsed.unidadesExtras) };
    } else {
      conteudo = { liberado: true };
    }

    return {
      nome: data.nome,
      descricao: data.descricao,
      tipo: data.tipo,
      preco: data.preco,
      ativo: data.ativo,
      conteudo,
      precoPromocional: data.precoPromocional,
      precoPromocionalInicio: data.precoPromocionalInicio,
      precoPromocionalFim: data.precoPromocionalFim,
    };
  });
