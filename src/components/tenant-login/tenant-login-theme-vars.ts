import type { PaletaSlug } from "@/lib/tenant-site-themes";
import { resolvePaletaSlug } from "@/lib/tenant-site-themes";
import type { CSSProperties } from "react";

const VINTAGE_ACCENT: Record<PaletaSlug, string> = {
  dourado: "#C8922A",
  "azul-royal": "#8B6914",
  "verde-esmeralda": "#6B7C3A",
  bordeaux: "#8B3A3A",
  "roxo-imperial": "#6B4E7A",
};

const PREMIUM_ACCENT: Record<PaletaSlug, string> = {
  dourado: "#D4A04E",
  "azul-royal": "#4A90D9",
  "verde-esmeralda": "#00C896",
  bordeaux: "#C0394B",
  "roxo-imperial": "#9B6DFF",
};

const CLASSICO_PALETAS: Record<
  PaletaSlug,
  { accent: string; bg: string; text: string }
> = {
  dourado: { accent: "#D4A04E", bg: "#F5F0E8", text: "#1A1C1E" },
  "azul-royal": { accent: "#1E3A8A", bg: "#F8FAFC", text: "#1E293B" },
  "verde-esmeralda": { accent: "#059669", bg: "#F0FDF4", text: "#064E3B" },
  bordeaux: { accent: "#9F1239", bg: "#FFF8F8", text: "#4C0519" },
  "roxo-imperial": { accent: "#6D28D9", bg: "#F5F3FF", text: "#2E1065" },
};

export function getClassicoLoginVars(
  paletaSlug: string | null | undefined,
): CSSProperties {
  const slug = resolvePaletaSlug(paletaSlug);
  const { accent, bg, text } = CLASSICO_PALETAS[slug];

  return {
    "--accent": accent,
    "--bg": bg,
    "--text": text,
    "--muted": `color-mix(in srgb, ${text} 55%, white)`,
  } as CSSProperties;
}

export function getVintageLoginVars(
  paletaSlug: string | null | undefined,
): CSSProperties {
  const slug = resolvePaletaSlug(paletaSlug);
  const accentVintage = VINTAGE_ACCENT[slug];

  return {
    "--bg-vintage": "#1A1209",
    "--paper": "#F5EDD8",
    "--ink": "#1A1209",
    "--ink-muted": "#5C4A2A",
    "--warm-white": "#FAF5E8",
    "--accent-vintage": accentVintage,
    "--accent": accentVintage,
  } as CSSProperties;
}

export function getPremiumLoginVars(
  paletaSlug: string | null | undefined,
): CSSProperties {
  const slug = resolvePaletaSlug(paletaSlug);
  const accent = PREMIUM_ACCENT[slug];

  return {
    "--accent": accent,
    "--bg-premium": "#080808",
    "--text-premium": "#F0EDE8",
    "--text-muted-premium": "rgba(240, 237, 232, 0.45)",
    "--border-premium": "rgba(240, 237, 232, 0.08)",
  } as CSSProperties;
}
