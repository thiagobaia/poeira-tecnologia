export const EFEITO_TRANSICAO_OPTIONS = [
  { slug: "fade", label: "Fade — dissolve suave" },
  { slug: "slide-left", label: "Slide — entra pela direita" },
  { slug: "slide-up", label: "Slide — sobe de baixo" },
  { slug: "zoom-cross", label: "Zoom cruzado" },
  { slug: "curtain", label: "Cortina vertical" },
  { slug: "blur-dissolve", label: "Desfoque" },
  { slug: "flash", label: "Flash de luz" },
  { slug: "diagonal-wipe", label: "Varredura diagonal" },
  { slug: "mosaic", label: "Mosaico de blocos" },
  { slug: "glitch", label: "Glitch digital" },
] as const;

export const EFEITO_FOTO_VIVA_OPTIONS = [
  { slug: "kenburns-classico", label: "Ken Burns — zoom e pan diagonal" },
  { slug: "kenburns-reverso", label: "Ken Burns reverso — abre lentamente" },
  { slug: "respiracao", label: "Respiração — pulso suave" },
  { slug: "drift-left", label: "Deriva — desloca para esquerda" },
  { slug: "drift-up", label: "Deriva — sobe lentamente" },
  { slug: "parallax", label: "Paralaxe — zoom central" },
  { slug: "pulso", label: "Pulso — batimento rítmico" },
  { slug: "oscilacao", label: "Oscilação — movimento circular" },
  { slug: "zoom-dramatico", label: "Zoom dramático — abre com força" },
  { slug: "flicker", label: "Flicker — vibração orgânica" },
] as const;

export type EfeitoTransicaoSlug = (typeof EFEITO_TRANSICAO_OPTIONS)[number]["slug"];
export type EfeitoFotoVivaSlug = (typeof EFEITO_FOTO_VIVA_OPTIONS)[number]["slug"];

export const EFEITO_TRANSICAO_SLUGS = EFEITO_TRANSICAO_OPTIONS.map(
  (option) => option.slug,
) as [EfeitoTransicaoSlug, ...EfeitoTransicaoSlug[]];

export const EFEITO_FOTO_VIVA_SLUGS = EFEITO_FOTO_VIVA_OPTIONS.map(
  (option) => option.slug,
) as [EfeitoFotoVivaSlug, ...EfeitoFotoVivaSlug[]];

export const DEFAULT_EFEITO_TRANSICAO: EfeitoTransicaoSlug = "fade";
export const DEFAULT_EFEITO_FOTO_VIVA: EfeitoFotoVivaSlug = "kenburns-classico";
export const DEFAULT_TEMPO_TRANSICAO_SEGUNDOS = 5;
export const MIN_TEMPO_TRANSICAO_SEGUNDOS = 3;
export const MAX_TEMPO_TRANSICAO_SEGUNDOS = 15;

export const TRANSITION_DURATION_MS: Record<EfeitoTransicaoSlug, number> = {
  fade: 1200,
  "slide-left": 800,
  "slide-up": 800,
  "zoom-cross": 900,
  curtain: 800,
  "blur-dissolve": 1000,
  flash: 600,
  "diagonal-wipe": 900,
  mosaic: 1000,
  glitch: 600,
};

export function resolveEfeitoTransicao(slug: string | null | undefined): EfeitoTransicaoSlug {
  return EFEITO_TRANSICAO_SLUGS.includes(slug as EfeitoTransicaoSlug)
    ? (slug as EfeitoTransicaoSlug)
    : DEFAULT_EFEITO_TRANSICAO;
}

export function resolveEfeitoFotoViva(slug: string | null | undefined): EfeitoFotoVivaSlug {
  return EFEITO_FOTO_VIVA_SLUGS.includes(slug as EfeitoFotoVivaSlug)
    ? (slug as EfeitoFotoVivaSlug)
    : DEFAULT_EFEITO_FOTO_VIVA;
}

export function resolveHeroPhotos(
  fotosHero: string[] | undefined | null,
  fotoCapa: string | null,
): string[] {
  const fromHero = fotosHero?.filter((photo) => photo.trim().length > 0) ?? [];
  if (fromHero.length > 0) {
    return fromHero;
  }
  if (fotoCapa) {
    return [fotoCapa];
  }
  return [];
}
