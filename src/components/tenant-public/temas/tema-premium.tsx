"use client";

import { AgendarCta } from "@/components/store/agendar-cta";
import { ServicoExpandivel } from "@/components/store/servico-expandivel";
import {
  ProfissionalHotspot,
  StoreFaqGaleriaSections,
} from "@/components/store/store-hotspots";
import { PlanosSecao } from "@/components/tenant-public/planos-secao";
import { ProdutosSecao } from "@/components/tenant-public/produtos-secao";
import { PortfolioTrabalhosSecao } from "@/components/tenant-public/portfolio-secao";
import { ServicoIconInline } from "@/components/tenant-public/servico-icon-inline";
import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import { RedesSociaisPremium } from "@/components/tenant-public/redes-sociais-premium";
import { HeroSlideshow } from "@/components/tenant-public/hero-slideshow";
import { NichoDecorIcon } from "@/components/tenant-public/nicho-decor-icon";
import { eyebrowPublico, vocabDe } from "@/lib/nicho-vocabulario";
import { formatarData, formatarMoeda, tempoDoServico } from "@/lib/format";
import { resolveHeroPhotos } from "@/lib/hero-effects";
import { resolverRedesSociaisPublicas } from "@/lib/redes-sociais";
import {
  resolvePaletaSlug,
  type PaletaSlug,
} from "@/lib/tenant-site-themes";
import localFont from "next/font/local";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import styles from "./tema-premium.module.css";

const inter = localFont({
  src: [
    { path: "../../../../public/fonts/inter/300-normal.woff2", weight: "300", style: "normal" },
    { path: "../../../../public/fonts/inter/400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../../../public/fonts/inter/600-normal.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
});

const cormorant = localFont({
  src: [
    { path: "../../../../public/fonts/cormorant-garamond/300-normal.woff2", weight: "300", style: "normal" },
    { path: "../../../../public/fonts/cormorant-garamond/700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
});

const courierPrime = localFont({
  src: [
    { path: "../../../../public/fonts/courier-prime/400-normal.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
});

const LeafletMapLazy = dynamic(
  () =>
    import("@/components/maps/leaflet-map").then((module) => ({
      default: module.LeafletMapView,
    })),
  { ssr: false },
);

const PALETAS: Record<PaletaSlug, { accent: string }> = {
  dourado: { accent: "#D4A04E" },
  "azul-royal": { accent: "#4A90D9" },
  "verde-esmeralda": { accent: "#00C896" },
  bordeaux: { accent: "#C0394B" },
  "roxo-imperial": { accent: "#9B6DFF" },
};

function getThemeVars(paletaSlug: string | null | undefined): CSSProperties {
  const slug = resolvePaletaSlug(paletaSlug);
  const { accent } = PALETAS[slug];

  return {
    "--accent": accent,
    "--bg-premium": "#080808",
    "--surface-premium": "#111111",
    "--text-premium": "#F0EDE8",
    "--text-muted-premium": "rgba(240, 237, 232, 0.45)",
    "--border-premium": "rgba(240, 237, 232, 0.08)",
  } as CSSProperties;
}

function splitManifestoWords(frase: string) {
  return frase.trim().split(/\s+/).filter(Boolean);
}

function useScrollHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 100);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return scrolled;
}

function useInView<T extends HTMLElement>(
  _threshold = 0,
  onVisible?: () => void,
) {
  const ref = useRef<T | null>(null);
  // Dados sempre visíveis — não esconder via IntersectionObserver.
  const visible = true;
  const onVisibleRef = useRef(onVisible);
  onVisibleRef.current = onVisible;
  const calledRef = useRef(false);

  useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;
    onVisibleRef.current?.();
  }, []);

  return { ref, visible };
}

function PremiumHeader({
  nome,
  logo,
  loginPath,
}: {
  nome: string;
  logo: string | null;
  loginPath: string;
}) {
  const scrolled = useScrollHeader();

  return (
    <header
      className={`${styles.header} ${scrolled ? styles.headerScrolled : ""}`}
    >
      <div>
        {logo ? (
          <Image
            src={logo}
            alt={nome}
            width={260}
            height={60}
            className={styles.headerLogo}
          />
        ) : (
          <span className={`${inter.className} ${styles.headerName}`}>
            {nome}
          </span>
        )}
      </div>
      <Link
        href={loginPath}
        className={`${courierPrime.className} ${styles.headerLogin}`}
      >
        Entrar
      </Link>
    </header>
  );
}

function ManifestoSection({
  frase,
  nome,
}: {
  frase: string;
  nome: string;
}) {
  const words = splitManifestoWords(frase);
  const [attributionVisible, setAttributionVisible] = useState(false);
  const { ref, visible } = useInView<HTMLElement>(0.15, () => {
    window.setTimeout(() => setAttributionVisible(true), 600);
  });

  return (
    <section ref={ref} className={styles.manifesto} aria-label="Manifesto">
      <div className={styles.manifestoInner}>
        <p className={`${cormorant.className} ${styles.manifestoFrase}`}>
          {words.map((word, index) => {
            const isLast = index === words.length - 1;
            return (
              <span
                key={`${word}-${index}`}
                className={`${styles.manifestoWord} ${
                  visible ? styles.manifestoWordVisible : ""
                } ${isLast ? styles.manifestoWordAccent : ""}`}
                style={
                  visible
                    ? { transitionDelay: `${index * 80}ms` }
                    : undefined
                }
              >
                {word}
              </span>
            );
          })}
        </p>
        <p
          className={`${inter.className} ${styles.manifestoAttribution} ${
            attributionVisible ? styles.manifestoAttributionVisible : ""
          }`}
        >
          {nome}
        </p>
      </div>
    </section>
  );
}

function ProfissionalPanel({
  profissional,
  index,
}: {
  profissional: TenantPublicPageProps["profissionais"][number];
  index: number;
}) {
  const { ref, visible } = useInView<HTMLDivElement>();

  return (
    <ProfissionalHotspot profissional={profissional} className={styles.proPanel}>
      <div className={styles.proPhotoCol}>
        {profissional.foto ? (
          <>
            <Image
              src={profissional.foto}
              alt={profissional.nome}
              width={1200}
              height={1600}
              className={styles.proPhoto}
            />
            <div className={styles.proPhotoOverlay} aria-hidden />
          </>
        ) : (
          <div
            className={`${cormorant.className} ${styles.proPhotoPlaceholder}`}
          >
            {profissional.nome.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      <div ref={ref} className={styles.proInfoCol}>
        <p className={`${courierPrime.className} ${styles.proNumber}`}>
          {String(index + 1).padStart(2, "0")}
        </p>
        <h3
          className={`${cormorant.className} ${styles.proName} ${
            visible ? styles.proNameVisible : ""
          }`}
        >
          {profissional.nome}
        </h3>
        <div className={styles.proRule} aria-hidden />
        <p className={`${inter.className} ${styles.proSpecialty}`}>
          {profissional.especialidade}
        </p>
      </div>
    </ProfissionalHotspot>
  );
}

function ServicoRow({
  servico,
  index,
}: {
  servico: TenantPublicPageProps["servicos"][number];
  index: number;
}) {
  const { ref, visible } = useInView<HTMLButtonElement>();

  return (
    <ServicoExpandivel
      servico={servico}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          ref={ref}
          onClick={toggle}
          aria-expanded={open}
          className={`${styles.servicoRow} ${
            visible ? styles.servicoRowVisible : ""
          }`}
          style={visible ? { transitionDelay: `${index * 60}ms` } : undefined}
          role="row"
        >
          <div role="cell">
            {servico.imagemUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={servico.imagemUrl}
                alt=""
                aria-hidden
                className={styles.servicoIcon}
              />
            ) : (
              <ServicoIconInline
                iconeSlug={servico.iconeSlug}
                nome={servico.nome}
                size={32}
                className={styles.servicoIcon}
              />
            )}
            <span className={`${cormorant.className} ${styles.servicoName}`}>
              {servico.nome}
            </span>
            {servico.descricao ? (
              <span className={`${inter.className} ${styles.servicoDesc}`}>
                {servico.descricao}
              </span>
            ) : null}
          </div>
          <span className={`${inter.className} ${styles.servicoDuration}`}>
            {tempoDoServico(servico)}
          </span>
          <span className={`${cormorant.className} ${styles.servicoPrice}`}>
            {formatarMoeda(servico.preco)}
          </span>
        </button>
      )}
    />
  );
}

function AvaliacaoItem({
  avaliacao,
}: {
  avaliacao: TenantPublicPageProps["avaliacoes"][number];
}) {
  const { ref, visible } = useInView<HTMLElement>();

  return (
    <article
      ref={ref}
      className={`${styles.avaliacaoItem} ${
        visible ? styles.avaliacaoItemVisible : ""
      }`}
    >
      <div className={styles.stars} aria-label={`${avaliacao.nota} de 5`}>
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={`${inter.className} ${styles.star}`}>
            {index < avaliacao.nota ? "●" : "○"}
          </span>
        ))}
      </div>
      <p className={`${cormorant.className} ${styles.avaliacaoComment}`}>
        <span className={styles.avaliacaoQuote} aria-hidden>
          {" "}
        </span>
        {avaliacao.comentario}
      </p>
      <p className={`${inter.className} ${styles.avaliacaoAuthor}`}>
        {avaliacao.autorNome} · {formatarData(avaliacao.criadaEm)}
      </p>
      {avaliacao.resposta ? (
        <div className={styles.avaliacaoResposta}>
          <span className={`${courierPrime.className} ${styles.respostaLabel}`}>
            Resposta
          </span>
          {avaliacao.resposta}
        </div>
      ) : null}
    </article>
  );
}

function PremiumMap({
  latitude,
  longitude,
  enderecoFormatado,
  endereco,
  telefone,
  horarioFuncionamento,
  mostrarEndereco,
  mostrarTelefone,
}: {
  latitude: number;
  longitude: number;
  enderecoFormatado: string | null;
  endereco: string | null;
  telefone: string | null;
  horarioFuncionamento: string | null;
  mostrarEndereco: boolean;
  mostrarTelefone: boolean;
}) {
  const enderecoExibicao = enderecoFormatado ?? endereco;
  const mapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;
  const metaParts = [
    mostrarTelefone ? telefone : null,
    horarioFuncionamento,
  ].filter(Boolean);

  return (
    <section className={styles.localizacao} aria-label="Localização">
      <div className={styles.mapWrap}>
        <div className={styles.mapFilter}>
          <LeafletMapLazy
            latitude={latitude}
            longitude={longitude}
            readOnly
            className="h-full w-full border-0"
          />
        </div>
        <div className={styles.mapOverlay}>
          {mostrarEndereco && enderecoExibicao ? (
            <p className={`${cormorant.className} ${styles.mapAddress}`}>
              {enderecoExibicao}
            </p>
          ) : (
            <span />
          )}
          {metaParts.length > 0 ? (
            <p className={`${inter.className} ${styles.mapMeta}`}>
              {metaParts.join(" · ")}
            </p>
          ) : (
            <span />
          )}
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${inter.className} ${styles.mapLink}`}
          >
            Como chegar →
          </a>
        </div>
      </div>
    </section>
  );
}

function ServicosScissorsDecor({ nicho }: { nicho?: string | null }) {
  return (
    <div className={styles.servicosScissors} aria-hidden>
      <NichoDecorIcon
        nicho={nicho}
        size={220}
        className="h-full w-full opacity-80"
        fallback={
          <>
      <svg width="400" height="400" viewBox="0 0 100 100">
        <circle
          cx="25"
          cy="30"
          r="12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle
          cx="25"
          cy="70"
          r="12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line
          x1="33"
          y1="24"
          x2="80"
          y2="10"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line
          x1="33"
          y1="76"
          x2="80"
          y2="90"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line
          x1="33"
          y1="28"
          x2="55"
          y2="50"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line
          x1="33"
          y1="72"
          x2="55"
          y2="50"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
          </>
        }
      />
    </div>
  );
}

function AvaliacoesQuoteDecor() {
  return (
    <div className={styles.avaliacoesQuote} aria-hidden>
      <svg width="200" height="160" viewBox="0 0 60 48">
        <path
          d="M0 28 C0 12 8 4 24 0 L26 6 C18 8 14 14 14 22 L14 22 L28 22 L28 48 L0 48 Z"
          fill="currentColor"
        />
        <path
          d="M32 28 C32 12 40 4 56 0 L58 6 C50 8 46 14 46 22 L46 22 L60 22 L60 48 L32 48 Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}

function AppRazorDecor() {
  return (
    <div className={styles.appRazor} aria-hidden>
      <svg width="200" height="60" viewBox="0 0 200 60">
        <rect
          x="0"
          y="25"
          width="160"
          height="10"
          rx="2"
          fill="currentColor"
        />
        <polygon points="160,20 200,30 160,40" fill="currentColor" />
        <line
          x1="20"
          y1="25"
          x2="20"
          y2="35"
          stroke="var(--bg-premium)"
          strokeWidth="1.5"
        />
        <line
          x1="40"
          y1="25"
          x2="40"
          y2="35"
          stroke="var(--bg-premium)"
          strokeWidth="1.5"
        />
        <line
          x1="60"
          y1="25"
          x2="60"
          y2="35"
          stroke="var(--bg-premium)"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}

function IPhoneMockup({ nome }: { nome: string }) {
  const initial = nome.charAt(0).toUpperCase();

  return (
    <div className={styles.iphone} aria-hidden>
      <div className={styles.iphoneIsland} />
      <div className={styles.iphoneScreen}>
        <div className={`${inter.className} ${styles.iphoneAppIcon}`}>
          {initial}
        </div>
        <p className={`${inter.className} ${styles.iphoneAppName}`}>{nome}</p>
      </div>
    </div>
  );
}

export function TemaPremium({
  nome,
  fraseManifesto,
  logo,
  fotoCapa,
  fotosHero,
  efeitoTransicao,
  tempoTransicaoSegundos,
  efeitoFotoViva,
  efeitoFotoVivaAtivo,
  endereco,
  latitude,
  longitude,
  enderecoFormatado,
  telefone,
  instagram,
  facebook,
  tiktok,
  youtube,
  siteUrl,
  horarioFuncionamento,
  loginPath,
  paletaSlug,
  profissionais,
  servicos,
  produtos,
  planos,
  avaliacoes,
  faqs = [],
  galeriaFotos = [],
  portfolioItens = [],
  mostrarProfissionais,
  mostrarServicos,
  mostrarAvaliacoes,
  mostrarEndereco,
  mostrarTelefone,
  mostrarRedesSociais,
  unidadeNicho,
  unidadeSubSegmento,
}: TenantPublicPageProps) {
  const themeVars = getThemeVars(paletaSlug);
  const heroPhotos = resolveHeroPhotos(fotosHero, fotoCapa);
  const manifesto =
    fraseManifesto?.trim() ||
    vocabDe(unidadeNicho, unidadeSubSegmento).fraseManifestoPadrao;
  const heroEyebrow = eyebrowPublico(
    unidadeNicho,
    unidadeSubSegmento,
    "Barbearia tradicional",
  );
  const temMapa = latitude !== null && longitude !== null;
  const redes = resolverRedesSociaisPublicas({
    instagram,
    facebook,
    tiktok,
    youtube,
    siteUrl,
  });

  return (
    <div
      className={`${inter.className} ${styles.root}`}
      style={themeVars}
    >
      <div className={styles.accentLine} aria-hidden />

      <PremiumHeader nome={nome} logo={logo} loginPath={loginPath} />

      <section className={styles.hero} aria-label="Capa">
        <HeroSlideshow
          fotos={heroPhotos}
          efeitoTransicao={efeitoTransicao}
          tempoTransicaoSegundos={tempoTransicaoSegundos}
          efeitoFotoViva={efeitoFotoViva}
          efeitoFotoVivaAtivo={efeitoFotoVivaAtivo}
          photoFilter="brightness(0.5) contrast(1.1)"
          alt={`Foto de capa ${nome}`}
          className="absolute inset-0"
        >
          <div className={styles.heroOverlayBase} />
          <div className={styles.heroOverlayGradient} />
          <div className={styles.heroStage}>
            <div className={styles.heroContent}>
              <p className={`${courierPrime.className} ${styles.heroEyebrow}`}>
                {heroEyebrow}
              </p>
              <h1 className={`${cormorant.className} ${styles.heroName}`}>
                {nome}
              </h1>
              <div className={styles.heroRule} aria-hidden />
            </div>
            <div className={styles.scrollIndicator}>
              <div className={styles.scrollLine} aria-hidden />
              <span className={`${courierPrime.className} ${styles.scrollText}`}>
                descer
              </span>
            </div>
          </div>
        </HeroSlideshow>
      </section>

      <ManifestoSection frase={manifesto} nome={nome} />

      {mostrarProfissionais && profissionais.length > 0 ? (
        <section className={styles.profissionais} aria-label={vocabDe(unidadeNicho, unidadeSubSegmento).nossosProfissionais}>
          {profissionais.map((profissional, index) => (
            <div key={profissional.id}>
              {index > 0 ? <hr className={styles.proDivider} /> : null}
              <ProfissionalPanel
                profissional={profissional}
                index={index}
              />
            </div>
          ))}
        </section>
      ) : null}

      {mostrarServicos && servicos.length > 0 ? (
        <section className={styles.servicos} aria-label="Serviços">
          <div className={styles.servicosGlow} aria-hidden />
          <ServicosScissorsDecor nicho={unidadeNicho} />
          <div className={styles.servicosContent}>
            <p className={`${courierPrime.className} ${styles.sectionLabel}`}>
              Serviços
            </p>
            <div role="table" className={styles.servicosTable}>
              <div
                role="row"
                className={`${courierPrime.className} ${styles.servicosHead}`}
              >
                <span role="columnheader">Serviço</span>
                <span role="columnheader">Duração</span>
                <span role="columnheader">Valor</span>
              </div>
              {servicos.map((servico, index) => (
                <ServicoRow key={servico.id} servico={servico} index={index} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {produtos.length > 0 ? (
        <section className={styles.servicos} aria-label="Produtos">
          <div className={styles.servicosContent}>
            <ProdutosSecao
              produtos={produtos}
              variante="premium"
              labelClassName={courierPrime.className}
              titleClassName={cormorant.className}
            />
          </div>
        </section>
      ) : null}

      {planos.length > 0 ? (
        <section className={styles.servicos} aria-label="Planos">
          <div className={styles.servicosContent}>
            <PlanosSecao
              planos={planos}
              telefone={telefone}
              variante="premium"
              labelClassName={courierPrime.className}
              titleClassName={cormorant.className}
            />
          </div>
        </section>
      ) : null}

      <PortfolioTrabalhosSecao
        itens={portfolioItens}
        mostrarProfissional={profissionais.length > 1}
      />

      {mostrarAvaliacoes && avaliacoes.length > 0 ? (
        <section className={styles.avaliacoes} aria-label="Depoimentos">
          <AvaliacoesQuoteDecor />
          <div className={styles.avaliacoesContent}>
            <p className={`${courierPrime.className} ${styles.sectionLabel}`}>
              Depoimentos
            </p>
            <div className={styles.avaliacoesList}>
              {avaliacoes.map((avaliacao) => (
                <AvaliacaoItem key={avaliacao.id} avaliacao={avaliacao} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {mostrarRedesSociais && redes.length > 0 ? (
        <RedesSociaisPremium
          redes={redes}
          labelClassName={courierPrime.className}
        />
      ) : null}

      {mostrarEndereco && temMapa && latitude !== null && longitude !== null ? (
        <PremiumMap
          latitude={latitude}
          longitude={longitude}
          enderecoFormatado={enderecoFormatado}
          endereco={endereco}
          telefone={telefone}
          horarioFuncionamento={horarioFuncionamento}
          mostrarEndereco={mostrarEndereco}
          mostrarTelefone={mostrarTelefone}
        />
      ) : null}

      <section className={styles.app} aria-label="Agendamento">
        <div className={styles.appGrid} aria-hidden />
        <div className={styles.appGridFade} aria-hidden />
        <AppRazorDecor />
        <div className={styles.appInner}>
          <p className={`${courierPrime.className} ${styles.sectionLabel}`}>
            Agendamento
          </p>
          <h2 className={`${cormorant.className} ${styles.appHeading}`}>
            Agende quando quiser.
          </h2>
          <p className={`${inter.className} ${styles.appSubtext}`}>
            Escolha serviço e horário aqui mesmo, sem baixar app e sem criar
            conta.
          </p>
          <AgendarCta
            loginPath={loginPath}
            className={`${inter.className} ${styles.heroCta}`}
          >
            Agendar horário
          </AgendarCta>
          <IPhoneMockup nome={nome} />
        </div>
      </section>

      <StoreFaqGaleriaSections faqs={faqs} galeria={galeriaFotos} />

      <footer className={styles.footer}>
        <p className={`${inter.className} ${styles.footerLeft}`}>
          © 2026 {nome}
        </p>
        <p className={`${inter.className} ${styles.footerRight}`}>
          Powered by Poeira Tecnologia
        </p>
      </footer>
    </div>
  );
}
