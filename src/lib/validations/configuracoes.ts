import { parseNumeroBr } from "@/lib/fiscal/campos-regime";
import { REGIMES, TIPOS_JURIDICOS } from "@/lib/fiscal/regimes";
import { normalizeHexColor } from "@/lib/store-accent";
import { CLASSICO_PALETA_SLUGS, PALETA_SLUGS, TEMA_SLUGS } from "@/lib/tenant-site-themes";
import {
  EFEITO_FOTO_VIVA_SLUGS,
  EFEITO_TRANSICAO_SLUGS,
} from "@/lib/hero-effects";
import { z } from "zod";

function emptyToUndefined(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return undefined;
  }

  return value;
}

const optionalTrimmedString = (max: number, message: string) =>
  z.preprocess(
    (value) => {
      const normalized = emptyToUndefined(value);
      if (normalized === undefined) {
        return undefined;
      }

      const trimmed = String(normalized).trim();
      return trimmed.length > 0 ? trimmed : undefined;
    },
    z.string().max(max, message).optional(),
  );

const optionalEnum = <T extends readonly [string, ...string[]]>(
  values: T,
  message: string,
) =>
  z.preprocess(
    (value) => emptyToUndefined(value),
    z.enum(values, { message }).optional(),
  );

const optionalCoordinate = (min: number, max: number, message: string) =>
  z.preprocess((value) => {
    const normalized = emptyToUndefined(value);
    if (normalized === undefined) {
      return undefined;
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : undefined;
  }, z.number().min(min, message).max(max, message).optional());

/** Base sem refinements: permite .pick/.omit (Zod 4 proíbe em schemas refinados). */
export const negocioBaseSchema = z.object({
  nome: z.preprocess(
    (value) => String(emptyToUndefined(value) ?? "").trim(),
    z
      .string()
      .min(2, "Nome deve ter pelo menos 2 caracteres.")
      .max(100, "Nome deve ter no máximo 100 caracteres."),
  ),
  sobre: optionalTrimmedString(2000, "Sobre deve ter no máximo 2000 caracteres."),
  fraseManifesto: optionalTrimmedString(
    60,
    "Frase manifesto deve ter no máximo 60 caracteres.",
  ),
  cep: optionalTrimmedString(9, "CEP inválido."),
  logradouro: optionalTrimmedString(200, "Logradouro deve ter no máximo 200 caracteres."),
  numero: optionalTrimmedString(20, "Número muito longo."),
  complemento: optionalTrimmedString(100, "Complemento muito longo."),
  bairro: optionalTrimmedString(100, "Bairro muito longo."),
  cidade: optionalTrimmedString(120, "Cidade muito longa."),
  estado: optionalTrimmedString(2, "Estado inválido."),
  latitude: optionalCoordinate(-90, 90, "Latitude inválida."),
  longitude: optionalCoordinate(-180, 180, "Longitude inválida."),
  limparEndereco: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean().optional(),
  ),
  telefone: optionalTrimmedString(20, "Telefone muito longo."),
  instagram: optionalTrimmedString(200, "Instagram muito longo."),
  facebook: optionalTrimmedString(200, "Facebook muito longo."),
  tiktok: optionalTrimmedString(200, "TikTok muito longo."),
  youtube: optionalTrimmedString(200, "YouTube muito longo."),
  siteUrl: optionalTrimmedString(300, "URL do site muito longa."),
  removerLogo: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean(),
  ),
  removerFotoCapa: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean(),
  ),
  fotosHero: z
    .array(z.string().trim().min(1))
    .max(8, "Selecione no máximo 8 fotos."),
  galeriaFotosPublicas: z
    .array(z.string().trim().min(1))
    .max(24, "Selecione no máximo 24 fotos na galeria.")
    .optional(),
  efeitoTransicao: optionalEnum(
    EFEITO_TRANSICAO_SLUGS,
    "Selecione um efeito de transição válido.",
  ),
  tempoTransicaoSegundos: z.preprocess((value) => {
    const normalized = emptyToUndefined(value);
    if (normalized === undefined) {
      return undefined;
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : undefined;
  }, z.coerce.number().int().min(3).max(15).optional()),
  efeitoFotoViva: optionalEnum(
    EFEITO_FOTO_VIVA_SLUGS,
    "Selecione um efeito de foto viva válido.",
  ),
  efeitoFotoVivaAtivo: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean().optional(),
  ),
  temaSlug: optionalEnum(TEMA_SLUGS, "Selecione um tema válido."),
  paletaSlug: optionalEnum(
    [...PALETA_SLUGS, ...CLASSICO_PALETA_SLUGS] as [string, ...string[]],
    "Selecione uma paleta válida.",
  ),
  /** Clássico: base invertida. Ausente = não mexe. */
  baseClara: z.boolean().optional(),
  corAccent: z.preprocess(
    (value) => {
      if (value === null || value === undefined || value === "") {
        return null;
      }
      const normalized = normalizeHexColor(String(value));
      return normalized;
    },
    z
      .string()
      .regex(/^#[0-9A-F]{6}$/i, "Informe uma cor hexadecimal válida.")
      .nullable()
      .optional(),
  ),
  mostrarProfissionais: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean().optional(),
  ),
  mostrarServicos: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean().optional(),
  ),
  mostrarAvaliacoes: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean().optional(),
  ),
  mostrarEndereco: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean().optional(),
  ),
  mostrarTelefone: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean().optional(),
  ),
  mostrarWhatsapp: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean().optional(),
  ),
  mostrarRedesSociais: z.preprocess(
    (value) => value === true || value === "true",
    z.boolean().optional(),
  ),
  // Só o Meu Site manda esses dois: ausente = não mexe.
  mostrarProdutos: z.boolean().optional(),
  mostrarPlanos: z.boolean().optional(),
  tipoJuridico: optionalEnum(TIPOS_JURIDICOS, "Tipo jurídico inválido."),
  cnpj: z
    .string()
    .optional()
    .transform((value) => {
      if (!value) return undefined;
      const digits = value.replace(/\D/g, "");
      return digits.length > 0 ? digits : undefined;
    }),
  cpfProprietario: z
    .string()
    .optional()
    .transform((value) => {
      if (!value) return undefined;
      const digits = value.replace(/\D/g, "");
      return digits.length > 0 ? digits : undefined;
    }),
  nomeProprietario: optionalTrimmedString(120, "Nome do proprietário muito longo."),
  regimeTributario: optionalEnum(REGIMES, "Regime tributário inválido."),
  ano: z.preprocess((value) => {
    const normalized = emptyToUndefined(value);
    if (normalized === undefined) {
      return undefined;
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? Math.trunc(parsed) : undefined;
  }, z.number().int().min(2000, "Ano inválido.").max(2100, "Ano inválido.").optional()),
  valoresFiscais: z.preprocess((value) => {
    if (value === null || value === undefined || value === "") {
      return undefined;
    }

    if (typeof value === "object" && !Array.isArray(value)) {
      return value;
    }

    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        return undefined;
      }
    }

    return undefined;
  }, z.record(z.string(), z.union([z.number(), z.string()])).optional()),
});

export const negocioSchema = negocioBaseSchema.superRefine((data, ctx) => {
  if (!data.valoresFiscais) {
    return;
  }

  for (const [chave, valor] of Object.entries(data.valoresFiscais)) {
    if (valor === "" || valor === null || valor === undefined) {
      continue;
    }

    const num = parseNumeroBr(valor);
    if (num === null) {
      ctx.addIssue({
        code: "custom",
        path: ["valoresFiscais", chave],
        message: "Informe um número válido.",
      });
    }
  }
});

export type NegocioFormData = z.infer<typeof negocioSchema>;

export const whatsappTemplatesSchema = z.object({
  whatsappConfirmarTemplate: z
    .string()
    .trim()
    .min(10, "Mensagem muito curta.")
    .max(1000, "Mensagem deve ter no máximo 1000 caracteres."),
  whatsappCancelarTemplate: z
    .string()
    .trim()
    .min(10, "Mensagem muito curta.")
    .max(1000, "Mensagem deve ter no máximo 1000 caracteres."),
  whatsappRemarcarTemplate: z
    .string()
    .trim()
    .min(10, "Mensagem muito curta.")
    .max(1000, "Mensagem deve ter no máximo 1000 caracteres."),
});

function parseOptionalCoordinate(value: FormDataEntryValue | null) {
  if (value === null || value === undefined || value === "") {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseOptionalString(value: FormDataEntryValue | null) {
  if (value === null || value === undefined) {
    return undefined;
  }

  const trimmed = String(value).trim();
  return trimmed ? trimmed : undefined;
}

function parseListaDeFotos(
  formData: FormData,
  campo: string,
  limite: number,
): string[] {
  const raw = formData.get(campo)?.toString().trim() ?? "[]";

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, limite);
  } catch {
    return [];
  }
}

function parseFotosHero(formData: FormData): string[] {
  return parseListaDeFotos(formData, "fotosHero", 8);
}

function parseGaleriaFotosPublicas(formData: FormData): string[] {
  return parseListaDeFotos(formData, "galeriaFotosPublicas", 24);
}

export function parseNegocioFormData(formData: FormData) {
  return {
    nome: formData.get("nome"),
    sobre: parseOptionalString(formData.get("sobre")),
    fraseManifesto: parseOptionalString(formData.get("fraseManifesto")),
    cep: parseOptionalString(formData.get("cep")),
    logradouro: parseOptionalString(formData.get("logradouro")),
    numero: parseOptionalString(formData.get("numero")),
    complemento: parseOptionalString(formData.get("complemento")),
    bairro: parseOptionalString(formData.get("bairro")),
    cidade: parseOptionalString(formData.get("cidade")),
    estado: parseOptionalString(formData.get("estado")),
    latitude: parseOptionalCoordinate(formData.get("latitude")),
    longitude: parseOptionalCoordinate(formData.get("longitude")),
    limparEndereco: formData.get("limparEndereco") === "true",
    telefone: parseOptionalString(formData.get("telefone")),
    instagram: parseOptionalString(formData.get("instagram")),
    facebook: parseOptionalString(formData.get("facebook")),
    tiktok: parseOptionalString(formData.get("tiktok")),
    youtube: parseOptionalString(formData.get("youtube")),
    siteUrl: parseOptionalString(formData.get("siteUrl")),
    removerLogo: formData.get("removerLogo") === "true",
    removerFotoCapa: formData.get("removerFotoCapa") === "true",
    fotosHero: parseFotosHero(formData),
    galeriaFotosPublicas: parseGaleriaFotosPublicas(formData),
    efeitoTransicao: parseOptionalString(formData.get("efeitoTransicao")),
    tempoTransicaoSegundos: parseOptionalString(formData.get("tempoTransicaoSegundos")),
    efeitoFotoViva: parseOptionalString(formData.get("efeitoFotoViva")),
    efeitoFotoVivaAtivo: formData.get("efeitoFotoVivaAtivo") === "true",
    temaSlug: parseOptionalString(formData.get("temaSlug")),
    paletaSlug: parseOptionalString(formData.get("paletaSlug")),
    corAccent: parseOptionalString(formData.get("corAccent")),
    baseClara: formData.has("baseClara")
      ? formData.get("baseClara") === "true"
      : undefined,
    mostrarProfissionais: formData.get("mostrarProfissionais") === "true",
    mostrarServicos: formData.get("mostrarServicos") === "true",
    mostrarAvaliacoes: formData.get("mostrarAvaliacoes") === "true",
    mostrarEndereco: formData.get("mostrarEndereco") === "true",
    mostrarTelefone: formData.get("mostrarTelefone") === "true",
    mostrarWhatsapp: formData.get("mostrarWhatsapp") === "true",
    mostrarRedesSociais: formData.get("mostrarRedesSociais") === "true",
    mostrarProdutos: formData.has("mostrarProdutos")
      ? formData.get("mostrarProdutos") === "true"
      : undefined,
    mostrarPlanos: formData.has("mostrarPlanos")
      ? formData.get("mostrarPlanos") === "true"
      : undefined,
    tipoJuridico: parseOptionalString(formData.get("tipoJuridico")),
    cnpj: parseOptionalString(formData.get("cnpj")),
    cpfProprietario: parseOptionalString(formData.get("cpfProprietario")),
    nomeProprietario: parseOptionalString(formData.get("nomeProprietario")),
    regimeTributario: parseOptionalString(formData.get("regimeTributario")),
    ano: parseOptionalString(formData.get("anoFiscal")),
    valoresFiscais: parseValoresFiscais(formData),
  };
}

function parseValoresFiscais(formData: FormData): Record<string, unknown> | undefined {
  const raw = formData.get("valoresFiscais")?.toString().trim();
  if (!raw) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

export function parseWhatsappTemplatesFormData(formData: FormData) {
  return {
    whatsappConfirmarTemplate: formData.get("whatsappConfirmarTemplate"),
    whatsappCancelarTemplate: formData.get("whatsappCancelarTemplate"),
    whatsappRemarcarTemplate: formData.get("whatsappRemarcarTemplate"),
  };
}
