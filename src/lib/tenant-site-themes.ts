import type { CSSProperties } from "react";
import { contraste, corAcessivel, hexParaRgb } from "@/lib/cor-acessivel";
import { isNichoEstetica } from "@/lib/nicho";

export const TEMA_SLUGS_PADRAO = [
  "classico",
  "premium",
  "vintage",
  "speakeasy",
  "heritage",
  "studio",
  "craft",
  "portrait",
  "prestige",
  "street",
  "quintal",
  "patinhas",
] as const;

export const TEMA_SLUGS_ESTETICA = [
  "rosa-quartzo",
  "nude-natural",
  "black",
  "lavanda",
  "atelie",
] as const;

export const TEMA_SLUGS = [
  ...TEMA_SLUGS_PADRAO,
  ...TEMA_SLUGS_ESTETICA,
] as const;
export type TemaSlug = (typeof TEMA_SLUGS)[number];
export type TemaSlugPadrao = (typeof TEMA_SLUGS_PADRAO)[number];
export type TemaSlugEstetica = (typeof TEMA_SLUGS_ESTETICA)[number];

export const PALETA_SLUGS = [
  "dourado",
  "azul-royal",
  "verde-esmeralda",
  "bordeaux",
  "roxo-imperial",
] as const;
export type PaletaSlug = (typeof PALETA_SLUGS)[number];

export const DEFAULT_TEMA_SLUG: TemaSlug = "classico";
export const DEFAULT_TEMA_ESTETICA_SLUG: TemaSlugEstetica = "rosa-quartzo";
export const DEFAULT_PALETA_SLUG: PaletaSlug = "dourado";

export type TenantPaleta = {
  slug: PaletaSlug;
  nome: string;
  accent: string;
  fundo: string;
  texto: string;
};

export type TemaCatalogo = "padrao" | "estetica";

export type TenantTema = {
  slug: TemaSlug;
  nome: string;
  catalogo: TemaCatalogo;
};

export const TENANT_PALETAS: TenantPaleta[] = [
  {
    slug: "dourado",
    nome: "Dourado",
    accent: "#D4A04E",
    fundo: "#F5F0E8",
    texto: "#1A1C1E",
  },
  {
    slug: "azul-royal",
    nome: "Azul Royal",
    accent: "#1E3A8A",
    fundo: "#F8FAFC",
    texto: "#1E293B",
  },
  {
    slug: "verde-esmeralda",
    nome: "Verde Esmeralda",
    accent: "#059669",
    fundo: "#F0FDF4",
    texto: "#064E3B",
  },
  {
    slug: "bordeaux",
    nome: "Bordeaux",
    accent: "#9F1239",
    fundo: "#FFF8F8",
    texto: "#4C0519",
  },
  {
    slug: "roxo-imperial",
    nome: "Roxo Imperial",
    accent: "#6D28D9",
    fundo: "#F5F3FF",
    texto: "#2E1065",
  },
];

export const TENANT_TEMAS: TenantTema[] = [
  { slug: "classico", nome: "Clássico", catalogo: "padrao" },
  { slug: "premium", nome: "Premium", catalogo: "padrao" },
  { slug: "vintage", nome: "Vintage", catalogo: "padrao" },
  { slug: "speakeasy", nome: "Speakeasy / Clube Privado", catalogo: "padrao" },
  { slug: "heritage", nome: "Heritage", catalogo: "padrao" },
  { slug: "studio", nome: "Studio", catalogo: "padrao" },
  { slug: "craft", nome: "Craft", catalogo: "padrao" },
  { slug: "portrait", nome: "Portrait", catalogo: "padrao" },
  { slug: "prestige", nome: "Prestige", catalogo: "padrao" },
  { slug: "street", nome: "Street", catalogo: "padrao" },
  { slug: "quintal", nome: "Quintal", catalogo: "padrao" },
  { slug: "patinhas", nome: "Patinhas", catalogo: "padrao" },
  { slug: "rosa-quartzo", nome: "Rosa Quartzo", catalogo: "estetica" },
  { slug: "nude-natural", nome: "Nude Natural", catalogo: "estetica" },
  { slug: "black", nome: "Black", catalogo: "estetica" },
  { slug: "lavanda", nome: "Lavanda", catalogo: "estetica" },
  { slug: "atelie", nome: "Ateliê", catalogo: "estetica" },
];

export const ESTETICA_TEMA_PALETTES: Record<
  TemaSlugEstetica,
  {
    fundo: string;
    texto: string;
    muted: string;
    surface: string;
    border: string;
    accent: string;
    secondary: string;
  }
> = {
  "rosa-quartzo": {
    fundo: "#FAFAF8",
    texto: "#2D2D2D",
    muted: "#6B6560",
    surface: "#FFFFFF",
    border: "#EDE6E0",
    accent: "#E8A0BF",
    secondary: "#C9A96E",
  },
  "nude-natural": {
    fundo: "#F5F0EB",
    texto: "#3D2E1E",
    muted: "#7A6A58",
    surface: "#FFFBF7",
    border: "#E4D8CC",
    accent: "#C4956A",
    secondary: "#8B9F82",
  },
  black: {
    fundo: "#1A1A1A",
    texto: "#F3EEE6",
    muted: "#B8AFA3",
    surface: "#242424",
    border: "#2E2E2E",
    accent: "#D4AF37",
    secondary: "#FFFFFF",
  },
  lavanda: {
    fundo: "#FFFFFF",
    texto: "#333333",
    muted: "#6F6A78",
    surface: "#F7F5FB",
    border: "#E6E1EE",
    accent: "#9B8EC4",
    secondary: "#D4A5A5",
  },
  atelie: {
    fundo: "#FFFFFF",
    texto: "#2B1D1E",
    muted: "#75605F",
    surface: "#F6EBE8",
    border: "#E9D8D3",
    accent: "#A0676B",
    secondary: "#EAD9C9",
  },
};

export function isTemaSlug(value: string): value is TemaSlug {
  return (TEMA_SLUGS as readonly string[]).includes(value);
}

export function isTemaEsteticaSlug(value: string): value is TemaSlugEstetica {
  return (TEMA_SLUGS_ESTETICA as readonly string[]).includes(value);
}

export function isTemaPadraoSlug(value: string): value is TemaSlugPadrao {
  return (TEMA_SLUGS_PADRAO as readonly string[]).includes(value);
}

export function isPaletaSlug(value: string): value is PaletaSlug {
  return (PALETA_SLUGS as readonly string[]).includes(value);
}

export function catalogoTemasDoNicho(nicho?: string | null): TemaCatalogo {
  return isNichoEstetica(nicho) ? "estetica" : "padrao";
}

export const TEMAS_SO_PET: readonly TemaSlug[] = ["quintal", "patinhas"];

export function temasDoNicho(nicho?: string | null, temaAtual?: string | null): TenantTema[] {
  const catalogo = catalogoTemasDoNicho(nicho);
  return TENANT_TEMAS.filter(
    // Modelos só de pet: a barbearia não escolhe, mas quem já usa continua com ele na lista.
    (tema) =>
      tema.catalogo === catalogo &&
      (!TEMAS_SO_PET.includes(tema.slug) || nicho === "PETSHOP" || temaAtual === tema.slug),
  );
}

/**
 * Modelo com que a conta nova nasce. Fica gravado no site dela, então não muda
 * o de quem já existe. `null`: nasce com o padrão do nicho.
 */
export function temaInicialDoNicho(nicho?: string | null): TemaSlug | null {
  if (nicho === "PETSHOP") return "quintal";
  if (nicho === "ESTETICA") return "atelie";
  return null;
}

export function defaultTemaDoNicho(nicho?: string | null): TemaSlug {
  return isNichoEstetica(nicho) ? DEFAULT_TEMA_ESTETICA_SLUG : DEFAULT_TEMA_SLUG;
}

export function resolveTemaSlug(
  value: string | null | undefined,
  nicho?: string | null,
): TemaSlug {
  if (value === "moderno") {
    return "classico";
  }

  if (isNichoEstetica(nicho)) {
    if (value && isTemaEsteticaSlug(value)) return value;
    return DEFAULT_TEMA_ESTETICA_SLUG;
  }

  if (nicho) {
    if (value && isTemaPadraoSlug(value)) return value;
    return DEFAULT_TEMA_SLUG;
  }

  if (value && isTemaSlug(value)) return value;
  return DEFAULT_TEMA_SLUG;
}

export function resolvePaletaSlug(value: string | null | undefined): PaletaSlug {
  if (value && isPaletaSlug(value)) {
    return value;
  }

  return DEFAULT_PALETA_SLUG;
}

export function getTenantPaleta(slug: PaletaSlug): TenantPaleta {
  return TENANT_PALETAS.find((paleta) => paleta.slug === slug) ?? TENANT_PALETAS[0];
}

export function getEsteticaTemaPalette(slug: TemaSlug) {
  if (!isTemaEsteticaSlug(slug)) {
    return ESTETICA_TEMA_PALETTES[DEFAULT_TEMA_ESTETICA_SLUG];
  }
  return ESTETICA_TEMA_PALETTES[slug];
}

export function getEsteticaTemaCssVars(slug: TemaSlug): CSSProperties {
  const paleta = getEsteticaTemaPalette(slug);
  return {
    "--bg": paleta.fundo,
    "--text": paleta.texto,
    "--background": paleta.fundo,
    "--foreground": paleta.texto,
    "--muted": paleta.muted,
    "--border": paleta.border,
    "--surface": paleta.surface,
    "--accent": paleta.accent,
    "--store-bg": paleta.fundo,
    "--store-bg-alt": paleta.surface,
    "--store-card": paleta.surface,
    "--store-text": paleta.texto,
    "--store-text-muted": paleta.muted,
    "--store-border": paleta.border,
    "--store-accent": paleta.accent,
    "--store-accent-secondary": paleta.secondary,
  } as CSSProperties;
}

export function getTenantPaletaCssVars(paletaSlug: PaletaSlug): CSSProperties {
  const { accent, fundo, texto } = getTenantPaleta(paletaSlug);

  return {
    "--accent": accent,
    "--bg": fundo,
    "--text": texto,
    "--accent-light": `color-mix(in srgb, ${accent} 15%, transparent)`,
    "--background": fundo,
    "--foreground": texto,
    "--accent-hover": `color-mix(in srgb, ${accent} 80%, ${texto})`,
    "--muted": `color-mix(in srgb, ${texto} 55%, ${fundo})`,
    "--border": `color-mix(in srgb, ${texto} 12%, ${fundo})`,
    "--surface": "#ffffff",
    "--concreto": `color-mix(in srgb, ${texto} 88%, ${fundo})`,
    "--mineral": fundo,
    "--tinta": texto,
    "--luz-servico": accent,
  } as CSSProperties;
}

/* ------------------------------------------------------------------------- */
/* Tema Clássico ("Navalha"): paletas de 3 cores; textos sempre calculados.    */
/* ------------------------------------------------------------------------- */

export const CLASSICO_PALETA_SLUGS = ["latao", "navalha", "aco"] as const;
export type ClassicoPaletaSlug = (typeof CLASSICO_PALETA_SLUGS)[number];
export const DEFAULT_CLASSICO_PALETA: ClassicoPaletaSlug = "latao";

export type ClassicoPaleta = {
  slug: ClassicoPaletaSlug;
  nome: string;
  /** Fundo principal (escuro). */
  base: string;
  /** Seções claras. */
  faixa: string;
  destaque: string;
};

export const CLASSICO_PALETAS: ClassicoPaleta[] = [
  { slug: "latao", nome: "Latão", base: "#0D0C0B", faixa: "#EEE8DD", destaque: "#E3B160" },
  { slug: "navalha", nome: "Navalha", base: "#0D0C0B", faixa: "#EEE8DD", destaque: "#E0533D" },
  { slug: "aco", nome: "Aço", base: "#121417", faixa: "#E6E8EB", destaque: "#7FB3FF" },
];

export function isClassicoPaletaSlug(value: unknown): value is ClassicoPaletaSlug {
  return (
    typeof value === "string" &&
    (CLASSICO_PALETA_SLUGS as readonly string[]).includes(value)
  );
}

export function resolveClassicoPaleta(slug: string | null | undefined): ClassicoPaleta {
  return (
    CLASSICO_PALETAS.find((p) => p.slug === slug) ??
    CLASSICO_PALETAS.find((p) => p.slug === DEFAULT_CLASSICO_PALETA)!
  );
}

const INK_CLARO = "#F2ECE2";
const INK_ESCURO = "#120F0C";
const INK2_CLARO = "#B3AA9C";
const INK2_ESCURO = "#4F483F";
const VERDE_ABERTO = "#7FCB8E";

function fundoEscuro(cor: string) {
  return contraste(cor, "#000000") < contraste(cor, "#FFFFFF");
}

/** Texto principal (≥ 7:1) e secundário (≥ 4.5:1) para um fundo. */
function inksPara(fundo: string) {
  const escuro = fundoEscuro(fundo);
  const ink = corAcessivel(escuro ? INK_CLARO : INK_ESCURO, fundo, {
    fallback: INK_ESCURO,
    minimo: 7,
  }).cor;
  const ink2 = corAcessivel(escuro ? INK2_CLARO : INK2_ESCURO, fundo, {
    fallback: INK2_ESCURO,
    minimo: 4.5,
  }).cor;
  return { ink, ink2 };
}

/** O seletor antigo salvava este dourado sempre; não é escolha do dono. */
const COR_PADRAO_LEGADA = "#D4A04E";

/** Cor própria do cliente no Clássico, ou null se não houver (ou for o padrão antigo). */
export function corPropriaDoClassico(corAccent: string | null | undefined) {
  if (!corAccent || !hexParaRgb(corAccent)) return null;
  const hex = corAccent.trim().toUpperCase();
  return hex === COR_PADRAO_LEGADA ? null : hex;
}

export type ClassicoTokens = {
  paleta: ClassicoPaleta;
  base: string;
  baseInk: string;
  baseInk2: string;
  faixa: string;
  faixaInk: string;
  faixaInk2: string;
  /** Destaque legível sobre a base. */
  destaque: string;
  /** Destaque legível sobre a faixa. */
  destaqueFaixa: string;
  destaqueInk: string;
  verde: string;
  /** Cor que o cliente escolheu (ou a da paleta), antes da correção. */
  destaqueOriginal: string;
  destaqueAjustado: boolean;
  contrasteDestaque: number;
};

/**
 * Tokens do Clássico. `corAccent` substitui só o destaque, corrigido contra a
 * base e contra a faixa. `baseClara` troca base ↔ faixa; os textos acompanham.
 */
export function getClassicoTokens(
  paletaSlug: string | null | undefined,
  corAccent: string | null | undefined,
  baseClara = false,
): ClassicoTokens {
  const paleta = resolveClassicoPaleta(paletaSlug);
  const base = baseClara ? paleta.faixa : paleta.base;
  const faixa = baseClara ? paleta.base : paleta.faixa;
  const { ink: baseInk, ink2: baseInk2 } = inksPara(base);
  const { ink: faixaInk, ink2: faixaInk2 } = inksPara(faixa);
  const original = corPropriaDoClassico(corAccent) ?? paleta.destaque;
  const sobreBase = corAcessivel(original, base, {
    fallback: paleta.destaque,
    textoClaro: fundoEscuro(base) ? baseInk : faixaInk,
    textoEscuro: fundoEscuro(base) ? faixaInk : baseInk,
  });
  const sobreFaixa = corAcessivel(original, faixa, { fallback: paleta.destaque });
  const verde = corAcessivel(VERDE_ABERTO, base, { fallback: VERDE_ABERTO }).cor;

  return {
    paleta,
    base,
    baseInk,
    baseInk2,
    faixa,
    faixaInk,
    faixaInk2,
    destaque: sobreBase.cor,
    destaqueFaixa: sobreFaixa.cor,
    destaqueInk: sobreBase.texto,
    verde,
    destaqueOriginal: original,
    destaqueAjustado: sobreBase.ajustada,
    contrasteDestaque: sobreBase.contraste,
  };
}

/** Variáveis do Clássico no host `[data-tema-store]` (as janelas copiam dali). */
export function getClassicoCssVars(
  paletaSlug: string | null | undefined,
  corAccent: string | null | undefined,
  baseClara = false,
): CSSProperties {
  const t = getClassicoTokens(paletaSlug, corAccent, baseClara);
  const linha = `color-mix(in srgb, ${t.baseInk} 14%, ${t.base})`;
  const superficie = `color-mix(in srgb, ${t.baseInk} 6%, ${t.base})`;

  return {
    "--base": t.base,
    "--base-ink": t.baseInk,
    "--base-ink-2": t.baseInk2,
    "--faixa": t.faixa,
    "--faixa-ink": t.faixaInk,
    "--faixa-ink-2": t.faixaInk2,
    "--destaque": t.destaque,
    "--destaque-faixa": t.destaqueFaixa,
    "--destaque-ink": t.destaqueInk,
    "--linha": linha,
    "--linha-faixa": `color-mix(in srgb, ${t.faixaInk} 14%, ${t.faixa})`,
    "--superficie": superficie,
    "--verde": t.verde,
    "--bg": t.base,
    "--text": t.baseInk,
    "--background": t.base,
    "--foreground": t.baseInk,
    "--muted": t.baseInk2,
    "--border": linha,
    "--surface": t.base,
    "--accent": t.destaque,
    "--accent-text": t.destaqueInk,
    "--accent-hover": `color-mix(in srgb, ${t.destaque} 88%, ${t.baseInk})`,
    "--accent-light": `color-mix(in srgb, ${t.destaque} 14%, ${t.base})`,
    "--store-bg": t.base,
    "--store-bg-alt": superficie,
    "--store-card": t.base,
    "--store-text": t.baseInk,
    "--store-text-muted": t.baseInk2,
    "--store-border": linha,
    "--store-accent": t.destaque,
    "--store-accent-text": t.destaqueInk,
    "--store-radius": "0px",
  } as CSSProperties;
}
