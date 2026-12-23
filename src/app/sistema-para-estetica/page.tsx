import { BarraFixa } from "@/components/home/nova/barra-fixa";
import { Dores } from "@/components/home/nova/dores";
import { HeroCadastro } from "@/components/home/nova/hero-cadastro";
import { HomeProvider, type OfertaHome } from "@/components/home/nova/home-estado";
import { Oferta } from "@/components/home/nova/oferta";
import { Planos } from "@/components/home/nova/planos";
import { Virada } from "@/components/home/nova/virada";
import "@/components/home/nova/nova-home.css";
import { Rodape } from "@/components/landing/barbearia/rodape";
import "@/components/landing/barbearia/barbearia.css";
import { JsonLd } from "@/components/seo/json-ld";
import { obterAncoraFundador, obterLoteAtivo } from "@/lib/fundador-lotes";
import { obterPlanosVitrine } from "@/lib/planos-vitrine";
import { getPlatformConfig, nichoAceitaCadastro } from "@/lib/platform-config";
import { getSiteConfig, resolveSiteBrandLogos } from "@/lib/site-config";
import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

// Estática com ISR: logo, planos e lote do Fundador vêm do banco.
export const dynamic = "force-dynamic";

const URL_PAGINA = "https://poeira.tech/sistema-para-estetica";
const TITULO = "Sistema para salão de beleza, estética, unhas e cílios | Poeira Tecnologia";
const DESCRICAO =
  "Site com o nome do seu negócio, clientes marcando sozinhas, anamnese e termo sem papel e pacotes de sessões. Para salão, estética, nail designer, sobrancelha e cílios. Sem cartão.";

export const metadata: Metadata = {
  metadataBase: new URL("https://poeira.tech"),
  title: { absolute: TITULO },
  description: DESCRICAO,
  alternates: { canonical: URL_PAGINA },
  robots: { index: true, follow: true },
  openGraph: {
    title: TITULO,
    description: DESCRICAO,
    url: URL_PAGINA,
    type: "website",
    locale: "pt_BR",
    siteName: "Poeira Tecnologia",
  },
  twitter: {
    card: "summary_large_image",
    title: TITULO,
    description: DESCRICAO,
  },
};

export const viewport: Viewport = {
  themeColor: "#1f1219",
};

/** Mesma barra de logo do topo da /sistema-para-barbearia. */
function Topo({ logo }: { logo: string | null }) {
  return (
    <div className="lpb">
      <div className="lpb-hero__top lpb-wrap">
        <Link href="/" className="lpb-hero__logo" aria-label="Poeira Tecnologia, página inicial">
          {logo ? (
            <Image src={logo} alt="" width={90} height={30} sizes="320px" style={{ width: "auto" }} />
          ) : (
            <span className="lpb-hero__wordmark">Poeira Tecnologia</span>
          )}
        </Link>
      </div>
    </div>
  );
}

export default async function SistemaParaEsteticaPage() {
  const [siteConfig, platformConfig, planos, lote, ancora] = await Promise.all([
    getSiteConfig(),
    getPlatformConfig(),
    obterPlanosVitrine().catch(() => []),
    obterLoteAtivo("ESTETICA").catch(() => null),
    obterAncoraFundador().catch(() => null),
  ]);
  const logos = resolveSiteBrandLogos(siteConfig);
  const aberto = nichoAceitaCadastro(platformConfig, "ESTETICA");

  if (!aberto) redirect("/");

  // Nicho fixo: só o lote de estética conta (sem vaga = dias grátis).
  const oferta: OfertaHome = {
    ancora,
    lotes:
      aberto && lote && lote.vagasRestantes > 0
        ? {
            ESTETICA: {
              preco: lote.preco,
              lote: lote.lote,
              vagasRestantes: lote.vagasRestantes,
            },
          }
        : {},
    diasTrial: platformConfig.diasTrial,
    nichos: aberto ? ["ESTETICA"] : [],
    logado: null,
  };

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Poeira Tecnologia para estética e beleza",
      description: DESCRICAO,
      url: URL_PAGINA,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "pt-BR",
      creator: { "@type": "Organization", name: "Poeira Tecnologia", url: "https://poeira.tech" },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: "https://poeira.tech" },
        { "@type": "ListItem", position: 2, name: "Sistema para estética", item: URL_PAGINA },
      ],
    },
  ];

  return (
    <div className="min-h-full">
      {schemas.map((s) => (
        <JsonLd key={s["@type"]} data={s} />
      ))}
      <HomeProvider oferta={oferta} nichoFixo="ESTETICA">
        <main className="nh" data-variante="estetica">
          <HeroCadastro variante="estetica" topo={<Topo logo={logos.logoTextoBranco} />} />
          <Dores variante="estetica" />
          <Virada variante="estetica" />
          <Oferta />
          <Planos planos={planos} />
          <BarraFixa />
        </main>
      </HomeProvider>
      <div className="lpb">
        <Rodape />
      </div>
    </div>
  );
}
