export const STORE_ACCENT_PRESETS = [
  "#2563EB",
  "#7C3AED",
  "#DC2626",
  "#EA580C",
  "#D97706",
  "#C4A265",
  "#65A30D",
  "#059669",
  "#0891B2",
  "#0EA5E9",
  "#6366F1",
  "#A855F7",
  "#EC4899",
  "#F43F5E",
  "#1a1a1a",
  "#525252",
  "#854D0E",
  "#166534",
  "#1E3A5F",
  "#7F1D1D",
] as const;

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function normalizeHexColor(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!HEX_RE.test(trimmed)) return null;

  if (trimmed.length === 4) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  return trimmed.toUpperCase();
}

/** Relative luminance (sRGB), 0–1. */
export function getRelativeLuminance(hex: string): number {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return 0;

  const raw = normalized.slice(1);
  const channels = [0, 2, 4].map((i) => {
    const c = Number.parseInt(raw.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

export function getAccentTextColor(accentHex: string): string {
  return getRelativeLuminance(accentHex) < 0.5 ? "#FFFFFF" : "#1A1A1A";
}

export function resolveStoreAccent(
  corAccent: string | null | undefined,
  fallbackAccent: string,
): string {
  return normalizeHexColor(corAccent) ?? normalizeHexColor(fallbackAccent) ?? "#2563EB";
}

/** Razão de contraste WCAG entre duas cores (1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [getRelativeLuminance(a), getRelativeLuminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/**
 * Texto sobre a cor de destaque com contraste ≥ 4.5:1: branco ou quase
 * preto, o que der mais contraste; se nenhum chegar a 4.5, preto puro.
 */
export function corTextoLegivel(accentHex: string): string {
  const branco = contrastRatio(accentHex, "#FFFFFF");
  const escuro = contrastRatio(accentHex, "#1A1A1A");
  if (branco >= escuro) return branco >= 4.5 ? "#FFFFFF" : "#000000";
  return escuro >= 4.5 ? "#1A1A1A" : "#000000";
}
