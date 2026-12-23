import { BarraFixa } from "@/components/home/nova/barra-fixa";
import { CtaFinal } from "@/components/home/nova/cta-final";
import { Dores } from "@/components/home/nova/dores";
import { Duvidas } from "@/components/home/nova/duvidas";
import { HeroCadastro } from "@/components/home/nova/hero-cadastro";
import { HomeProvider, type OfertaHome } from "@/components/home/nova/home-estado";
import { MontePraVoce } from "@/components/home/nova/monte-pra-voce";
import { Oferta } from "@/components/home/nova/oferta";
import { Planos } from "@/components/home/nova/planos";
import { Virada } from "@/components/home/nova/virada";
import "@/components/home/nova/nova-home.css";
import { URL_PAGINA } from "@/components/landing/barbearia/dados";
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

const TITULO = "Sistema para barbearia | Poeira Tecnologia";
const DESCRICAO =
  "Sistema para barbearia: site com o nome da sua barbearia, cliente marcando pelo link, agenda por barbeiro e comissão calculada. Sem cartão. Ou a gente monta pra você.";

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
  themeColor: "#0a0a0a",
};

/** Barra de logo do topo, igual à das landings de pet shop e estética. */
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

export default async function SistemaParaBarbeariaPage() {
  const [siteConfig, platformConfig, planos, lote, ancora] = await Promise.all([
    getSiteConfig(),
    getPlatformConfig(),
    obterPlanosVitrine().catch(() => []),
    obterLoteAtivo("BARBEARIA").catch(() => null),
    obterAncoraFundador().catch(() => null),
  ]);
  const logos = resolveSiteBrandLogos(siteConfig);
  const aberto = nichoAceitaCadastro(platformConfig, "BARBEARIA");

  if (!aberto) redirect("/");

  // Nicho fixo: só o lote de barbearia conta (sem vaga = dias grátis).
  const oferta: OfertaHome = {
    ancora,
    lotes:
      aberto && lote && lote.vagasRestantes > 0
        ? {
            BARBEARIA: {
              preco: lote.preco,
              lote: lote.lote,
              vagasRestantes: lote.vagasRestantes,
            },
          }
        : {},
    diasTrial: platformConfig.diasTrial,
    nichos: aberto ? ["BARBEARIA"] : [],
    logado: null,
  };

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Poeira Tecnologia para barbearia",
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
        { "@type": "ListItem", position: 2, name: "Sistema para barbearia", item: URL_PAGINA },
      ],
    },
  ];

  return (
    <div className="min-h-full">
      {schemas.map((s) => (
        <JsonLd key={s["@type"]} data={s} />
      ))}
      <HomeProvider oferta={oferta} nichoFixo="BARBEARIA">
        <main className="nh" data-variante="barbearia">
          <HeroCadastro variante="barbearia" topo={<Topo logo={logos.logoTextoBranco} />} />
          <Dores variante="barbearia" />
          <Virada variante="barbearia" />
          <Oferta />
          <Planos planos={planos} />
          <MontePraVoce />
          <Duvidas />
          <CtaFinal titulo="Digite o nome. Veja sua barbearia no ar." />
          <BarraFixa />
        </main>
      </HomeProvider>
      <div className="lpb">
        <Rodape />
      </div>
    </div>
  );
}
