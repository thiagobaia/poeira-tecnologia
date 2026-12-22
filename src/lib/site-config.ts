import { prisma } from "@/lib/prisma";
import { lerRedesSociais, REDES_PADRAO, type RedeSocial } from "@/lib/redes-sociais-plataforma";

export const SITE_CONFIG_ID = "singleton";

export const SITE_CONFIG_DEFAULTS = {
  heroLinha1: "Tudo que seu negócio precisa,",
  heroLinha2: "em um só lugar.",
  heroLinha3: "",
  heroTextoApoio:
    "Soluções, ferramentas digitais e desenvolvimento sob demanda — no mesmo lugar.",
  heroProvaSocial: "500+ negócios ativos",
  heroTransicaoSegundos: 7,
  heroUsarFundosNicho: false,
  corDestaque: "#D4A04E",
  imagemHero: null as string | null,
  logoTextoBranco: null as string | null,
  logoTextoPreto: null as string | null,
  iconeAzul: null as string | null,
  iconeBranco: null as string | null,
  iconePreto: null as string | null,
  favicon: null as string | null,
  fundoBarbearia: null as string | null,
  fundoAcademia: null as string | null,
  fundoPetshop: null as string | null,
  fundoEstetica: null as string | null,
  redesSociais: REDES_PADRAO as RedeSocial[],
};

export type SiteConfigData = typeof SITE_CONFIG_DEFAULTS;

export const SITE_BRAND_FALLBACKS = {
  logoTextoBranco: "/marca/logo-branco.png",
  logoTextoPreto: "/marca/logo-preto.png",
} as const;

export type SiteBrandLogos = {
  logoTextoBranco: string;
  logoTextoPreto: string;
};

export function resolveSiteBrandLogos(config: Pick<SiteConfigData, "logoTextoBranco" | "logoTextoPreto">): SiteBrandLogos {
  return {
    logoTextoBranco: config.logoTextoBranco ?? SITE_BRAND_FALLBACKS.logoTextoBranco,
    logoTextoPreto: config.logoTextoPreto ?? SITE_BRAND_FALLBACKS.logoTextoPreto,
  };
}

export async function getSiteBrandLogos(): Promise<SiteBrandLogos> {
  return resolveSiteBrandLogos(await getSiteConfig());
}

export async function getSiteConfig(): Promise<SiteConfigData> {
  try {
    const config = await prisma.siteConfig.findUnique({
      where: { id: SITE_CONFIG_ID },
    });

    if (!config) {
      return SITE_CONFIG_DEFAULTS;
    }

    return {
      heroLinha1: config.heroLinha1,
      heroLinha2: config.heroLinha2,
      heroLinha3: config.heroLinha3,
      heroTextoApoio: config.heroTextoApoio,
      heroProvaSocial: config.heroProvaSocial,
      heroTransicaoSegundos: config.heroTransicaoSegundos,
      heroUsarFundosNicho: config.heroUsarFundosNicho,
      corDestaque: config.corDestaque,
      imagemHero: config.imagemHero,
      logoTextoBranco: config.logoTextoBranco,
      logoTextoPreto: config.logoTextoPreto,
      iconeAzul: config.iconeAzul,
      iconeBranco: config.iconeBranco,
      iconePreto: config.iconePreto,
      favicon: config.favicon,
      fundoBarbearia: config.fundoBarbearia,
      fundoAcademia: config.fundoAcademia,
      fundoPetshop: config.fundoPetshop,
      fundoEstetica: config.fundoEstetica,
      redesSociais: lerRedesSociais(config.redesSociais),
    };
  } catch {
    return SITE_CONFIG_DEFAULTS;
  }
}
