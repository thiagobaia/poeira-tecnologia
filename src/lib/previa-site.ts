import { contraste } from "@/lib/cor-acessivel";
import { prisma } from "@/lib/prisma";
import {
  getClassicoTokens,
  getEsteticaTemaPalette,
  getTenantPaleta,
  isTemaEsteticaSlug,
  resolvePaletaSlug,
  resolveTemaSlug,
} from "@/lib/tenant-site-themes";

/** Cores do site do cliente pra prévia (as variáveis --pv-* da SitePreview). */
export type CoresPrevia = {
  fundo: string;
  texto: string;
  texto2: string;
  cartao: string;
  capa: string;
  capaTexto: string;
  destaque: string;
  destaqueTexto: string;
  linha: string;
};

function textoSobre(cor: string) {
  return contraste(cor, "#ffffff") >= contraste(cor, "#120f0c") ? "#ffffff" : "#120f0c";
}

/** Mesmo tema e paleta que o site público usa (ver tenant-site-themes). */
export function coresPreviaSite(config: {
  temaSlug: string | null;
  paletaSlug: string | null;
  corAccent: string | null;
  baseClara: boolean;
  nicho: string | null;
}): CoresPrevia {
  const tema = resolveTemaSlug(config.temaSlug, config.nicho);
  if (isTemaEsteticaSlug(tema)) {
    const p = getEsteticaTemaPalette(tema);
    return {
      fundo: p.fundo,
      texto: p.texto,
      texto2: p.muted,
      cartao: p.surface,
      capa: `linear-gradient(135deg, ${p.accent}, ${p.secondary})`,
      capaTexto: textoSobre(p.accent),
      destaque: p.accent,
      destaqueTexto: textoSobre(p.accent),
      linha: p.border,
    };
  }
  if (tema === "classico") {
    const t = getClassicoTokens(config.paletaSlug, config.corAccent, config.baseClara);
    return {
      fundo: t.base,
      texto: t.baseInk,
      texto2: t.baseInk2,
      cartao: `color-mix(in srgb, ${t.baseInk} 7%, ${t.base})`,
      capa: `linear-gradient(135deg, ${t.base}, color-mix(in srgb, ${t.baseInk} 18%, ${t.base}))`,
      capaTexto: t.baseInk,
      destaque: t.destaque,
      destaqueTexto: t.destaqueInk,
      linha: `color-mix(in srgb, ${t.baseInk} 16%, ${t.base})`,
    };
  }
  const p = getTenantPaleta(resolvePaletaSlug(config.paletaSlug));
  const destaque = config.corAccent ?? p.accent;
  return {
    fundo: p.fundo,
    texto: p.texto,
    texto2: `color-mix(in srgb, ${p.texto} 60%, ${p.fundo})`,
    cartao: "#ffffff",
    capa: `linear-gradient(135deg, ${p.texto}, color-mix(in srgb, ${destaque} 45%, ${p.texto}))`,
    capaTexto: "#ffffff",
    destaque,
    destaqueTexto: textoSobre(destaque),
    linha: `color-mix(in srgb, ${p.texto} 14%, ${p.fundo})`,
  };
}

/** Cores do site de uma unidade (sem config salva: o padrão do nicho). */
export async function coresPreviaDaUnidade(unidadeId: string): Promise<CoresPrevia> {
  const [config, unidade] = await Promise.all([
    prisma.tenantSiteConfig.findUnique({
      where: { unidadeId },
      select: { temaSlug: true, paletaSlug: true, corAccent: true, baseClara: true },
    }),
    prisma.unidade.findUnique({ where: { id: unidadeId }, select: { nicho: true } }),
  ]);
  return coresPreviaSite({
    temaSlug: config?.temaSlug ?? null,
    paletaSlug: config?.paletaSlug ?? null,
    corAccent: config?.corAccent ?? null,
    baseClara: config?.baseClara ?? false,
    nicho: unidade?.nicho ?? null,
  });
}
