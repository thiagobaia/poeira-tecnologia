import { z } from "zod";

export function slugifyFerramenta(text: string): string {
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

/** Um item por linha (máx. 20, 200 caracteres cada). */
function parseLinhas(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  return raw
    .split(/\r?\n/)
    .map((t) => t.replace(/^[-•*]\s*/, "").trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 20);
}

function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  if (typeof raw !== "string") return [];
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function parseUrlList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  if (typeof raw !== "string") return [];
  return raw
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 40);
}

const downloadItemSchema = z.object({
  label: z.string().trim().min(1).max(120),
  url: z.string().trim().min(1).max(2000),
  tipo: z.string().trim().max(40).optional().default("arquivo"),
  gratuito: z.boolean().optional().default(false),
});

export type FerramentaDownloadItem = z.infer<typeof downloadItemSchema>;

export function parseDownloadsJson(raw: unknown): FerramentaDownloadItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const res = downloadItemSchema.safeParse(item);
      return res.success ? res.data : null;
    })
    .filter((v): v is FerramentaDownloadItem => v !== null)
    .slice(0, 20);
}

function parseDownloads(raw: unknown): FerramentaDownloadItem[] {
  if (typeof raw !== "string" || raw.trim() === "") return [];
  try {
    return parseDownloadsJson(JSON.parse(raw));
  } catch {
    return [];
  }
}

export const FERRAMENTA_CATEGORIAS = [
  "app",
  "template",
  "material",
  "plugin",
] as const;
export type FerramentaCategoria = (typeof FERRAMENTA_CATEGORIAS)[number];

export const FERRAMENTA_STATUS = ["ATIVO", "INATIVO", "EM_BREVE"] as const;
export type FerramentaStatus = (typeof FERRAMENTA_STATUS)[number];

export const FERRAMENTA_BADGES = [
  "",
  "novo",
  "popular",
  "destaque",
  "em_breve",
] as const;
export type FerramentaBadge = (typeof FERRAMENTA_BADGES)[number];

export const FERRAMENTA_CAMPO_LABEL: Record<string, string> = {
  nome: "Nome",
  slug: "Slug",
  descricao: "Descrição completa",
  descricaoCurta: "Descrição curta",
  preco: "Preço",
  tags: "Tags",
  inclui: "O que vem junto",
  requisitos: "Requisitos",
  categoria: "Categoria",
  videoUrl: "URL do vídeo",
  documentacao: "Documentação",
  galeria: "Galeria",
  downloads: "Downloads",
  statusPublicacao: "Status de publicação",
  badge: "Badge visual",
  gratuita: "Ferramenta gratuita",
  linkPublico: "Link público",
};

export const ferramentaSchema = z
  .object({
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
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Use apenas letras minúsculas, números e hífen.",
      ),
    descricao: z
      .string()
      .trim()
      .max(20000, "Descrição muito longa.")
      .optional()
      .transform((v) => v ?? ""),
    descricaoCurta: z
      .string()
      .trim()
      .max(280, "Descrição curta deve ter no máximo 280 caracteres.")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    gratuita: z
      .union([z.literal("true"), z.literal("false")])
      .optional()
      .transform((value) => value === "true"),
    preco: z.coerce
      .number({ error: "Preço inválido." })
      .min(0, "Informe um preço válido.")
      .max(999999.99, "Preço muito alto."),
    ativa: z
      .union([z.literal("true"), z.literal("false")])
      .transform((value) => value === "true"),
    destaque: z
      .union([z.literal("true"), z.literal("false")])
      .transform((value) => value === "true"),
    imagemCapa: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    tags: z.unknown().transform(parseTags),
    inclui: z.unknown().transform(parseLinhas),
    requisitos: z.unknown().transform(parseLinhas),
    categoria: z
      .enum(FERRAMENTA_CATEGORIAS)
      .optional()
      .transform((v) => v ?? "app"),
    videoUrl: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    documentacao: z
      .string()
      .max(50000)
      .optional()
      .transform((v) => (v && v.trim().length > 0 ? v : null)),
    galeria: z.unknown().transform(parseUrlList),
    downloads: z.unknown().transform(parseDownloads),
    linkPublico: z
      .string()
      .trim()
      .max(500, "Link público muito longo.")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    statusPublicacao: z
      .enum(FERRAMENTA_STATUS)
      .optional()
      .transform((v) => v ?? "ATIVO"),
    badge: z
      .enum(["", "novo", "popular", "destaque", "em_breve", "gratuito"])
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .superRefine((data, ctx) => {
    if (!data.gratuita && data.preco < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["preco"],
        message: "Informe um preço de pelo menos R$ 1,00.",
      });
    }
    if (
      data.linkPublico &&
      !/^https?:\/\/.+/i.test(data.linkPublico)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["linkPublico"],
        message: "Informe uma URL válida começando com https://",
      });
    }
  })
  .transform((data) => ({
    ...data,
    preco: data.gratuita ? 0 : data.preco,
    badge: data.gratuita
      ? "gratuito"
      : data.badge === "gratuito"
        ? null
        : data.badge,
  }));

export const ferramentaVersaoSchema = z.object({
  versao: z
    .string()
    .trim()
    .min(1, "Informe o número da versão.")
    .max(40, "Versão muito longa."),
  changelog: z
    .string()
    .trim()
    .max(8000, "Changelog muito longo.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  linkDownload: z
    .string()
    .trim()
    .min(1, "Informe o link de download ou faça upload.")
    .max(2000, "Link muito longo."),
});
