import { BotaoWhatsapp } from "@/components/layout/botao-whatsapp";
import { RodapeCeu } from "@/components/layout/rodape-ceu";
import { SiteHeaderWrapper as SiteHeader } from "@/components/layout/site-header-wrapper";
import { JsonLd } from "@/components/seo/json-ld";
import { OrganizationSchema } from "@/components/seo/organization-schema";
import { schemaFaq, type ItemFaq, type Migalha } from "@/lib/seo";
import { getSiteConfig, resolveSiteBrandLogos } from "@/lib/site-config";
import Image from "next/image";
import Link from "next/link";
import { Children, isValidElement, type ReactNode } from "react";
import "./publico.css";

/**
 * Casca das páginas públicas: header transparente sobre o hero escuro,
 * schemas JSON-LD e rodapé. Não lê sessão no server (o header lê no
 * navegador), então a página pode ser estática com revalidate.
 */
/** Cor de destaque da página (ver publico.css). Coral é a da marca. */
export type TemaPublico = "coral" | "verde" | "azul" | "ambar" | "violeta";

export type FotoPublica = { src: string; alt: string; legenda?: string };

export async function PaginaPublica({
  children,
  schemas = [],
  tema = "coral",
}: {
  children: ReactNode;
  schemas?: Record<string, unknown>[];
  tema?: TemaPublico;
}) {
  const siteConfig = await getSiteConfig();
  const logos = resolveSiteBrandLogos(siteConfig);
  // O CTA final sai do <main> e vai pro céu do rodapé (como na home).
  const filhos = Children.toArray(children);
  const ultimo = filhos.at(-1);
  const cta = isValidElement(ultimo) && ultimo.type === CtaFaixa ? ultimo : null;
  const corpo = cta ? filhos.slice(0, -1) : filhos;
  const dataTema = tema === "coral" ? undefined : tema;
  return (
    <div className="min-h-full">
      <OrganizationSchema />
      {schemas.map((schema, i) => (
        <JsonLd key={i} data={schema} />
      ))}
      <SiteHeader heroEscuro logos={logos} />
      <main className="pp" data-tema={dataTema}>
        {corpo}
      </main>
      {/* Mesmo tema da página: o céu nasce na cor exata da última seção. */}
      <div className="pp pp-fim" data-tema={dataTema}>
        <RodapeCeu logos={logos} redes={siteConfig.redesSociais}>
          {cta}
        </RodapeCeu>
      </div>
      <BotaoWhatsapp />
    </div>
  );
}

/**
 * Hero escuro. Sem `aside` fica centralizado, com o mural de fotos embaixo.
 * Com `aside` e `fotos`, o aside (formulário) vai no centro entre as fotos.
 * Com `aside` sem fotos, texto e aside lado a lado (páginas de item).
 */
export function HeroPublico({
  eyebrow,
  titulo,
  sub,
  migalhas,
  children,
  aside,
  fotos,
  compacto = false,
  tituloLongo = false,
}: {
  eyebrow?: string;
  titulo: ReactNode;
  sub?: ReactNode;
  /** Caminho visual (o schema vai em `schemas` da página). */
  migalhas?: Migalha[];
  children?: ReactNode;
  aside?: ReactNode;
  fotos?: FotoPublica[];
  compacto?: boolean;
  tituloLongo?: boolean;
}) {
  const palco = Boolean(aside && fotos?.length);
  const centro = !aside || palco;
  const texto = (
    <div className="pp-hero__texto">
      {migalhas?.length ? <Migalhas itens={migalhas} /> : null}
      {eyebrow ? <p className="pp-eyebrow">{eyebrow}</p> : null}
      <h1 id="pp-hero-titulo" className={`pp-h1${tituloLongo ? " pp-h1--longo" : ""}`}>
        {titulo}
      </h1>
      {sub ? <p className="pp-sub">{sub}</p> : null}
      {children}
    </div>
  );

  let corpo: ReactNode;
  if (palco && fotos) {
    const meio = Math.ceil(fotos.length / 2);
    corpo = (
      <>
        {texto}
        <div className="pp-palco">
          <div className="pp-palco__lado">
            {fotos.slice(0, meio).map((f) => (
              <FotoMural key={f.src} foto={f} sizes="(max-width: 1039px) 45vw, 300px" />
            ))}
          </div>
          <div className="pp-palco__centro">{aside}</div>
          <div className="pp-palco__lado pp-palco__lado--direita">
            {fotos.slice(meio).map((f) => (
              <FotoMural key={f.src} foto={f} sizes="300px" />
            ))}
          </div>
        </div>
      </>
    );
  } else if (aside) {
    corpo = (
      <div className="pp-hero__grade pp-hero__grade--aside">
        {texto}
        <div className="pp-hero__aside">{aside}</div>
      </div>
    );
  } else {
    corpo = (
      <>
        {texto}
        {fotos?.length ? <MuralFotos fotos={fotos} /> : null}
      </>
    );
  }

  return (
    <section
      className={[
        "pp-hero",
        compacto ? "pp-hero--compacto" : "",
        centro ? "pp-hero--centro" : "",
        palco ? "pp-hero--palco" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-labelledby="pp-hero-titulo"
      data-hero-escuro
    >
      <div className="pp-wrap">{corpo}</div>
    </section>
  );
}

function FotoMural({ foto, sizes }: { foto: FotoPublica; sizes: string }) {
  return (
    <figure className="pp-mural__foto">
      <Image src={foto.src} alt={foto.alt} fill sizes={sizes} />
      {foto.legenda ? <figcaption className="pp-mural__legenda">{foto.legenda}</figcaption> : null}
    </figure>
  );
}

/** Fotos de gente de verdade, em alturas alternadas (3 no celular). */
export function MuralFotos({ fotos }: { fotos: FotoPublica[] }) {
  return (
    <div className="pp-mural" style={{ ["--fotos" as string]: fotos.length }}>
      {fotos.map((f) => (
        <FotoMural key={f.src} foto={f} sizes="(max-width: 719px) 33vw, 240px" />
      ))}
    </div>
  );
}

/** Foto de ponta a ponta com uma frase no centro, pra virar a página de assunto. */
export function FaixaFoto({
  foto,
  eyebrow,
  titulo,
  texto,
  children,
}: {
  foto: FotoPublica;
  eyebrow?: string;
  titulo: ReactNode;
  texto?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="pp-faixa" aria-label={foto.alt}>
      <Image src={foto.src} alt="" fill sizes="100vw" className="pp-faixa__img" />
      <div className="pp-wrap">
        <div className="pp-faixa__texto">
          {eyebrow ? <p className="pp-eyebrow">{eyebrow}</p> : null}
          <p className="pp-h2">{titulo}</p>
          {texto ? <p className="pp-lead">{texto}</p> : null}
          {children}
        </div>
      </div>
    </section>
  );
}

/** Cartão com foto de quem é o público (dono, dev, agência, empresa). */
export function CardPessoa({
  foto,
  tag,
  titulo,
  texto,
  href,
  acao,
}: {
  foto: FotoPublica;
  tag: string;
  titulo: string;
  texto: string;
  href?: string;
  acao?: string;
}) {
  return (
    <li className={`pp-card pp-pessoa${href ? " pp-card--link" : ""}`}>
      <div className="pp-pessoa__foto">
        <Image src={foto.src} alt={foto.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 300px" />
      </div>
      <div className="pp-pessoa__corpo">
        <p className="pp-pessoa__tag">{tag}</p>
        <h3 className="pp-card__titulo">
          {href ? (
            <Link href={href} className="pp-card__link">
              {titulo}
            </Link>
          ) : (
            titulo
          )}
        </h3>
        <p className="pp-card__texto">{texto}</p>
        {href && acao ? <p className="pp-card__mais">{acao} →</p> : null}
      </div>
    </li>
  );
}

export function Migalhas({ itens }: { itens: Migalha[] }) {
  const todos = [{ nome: "Início", caminho: "/" }, ...itens];
  return (
    <nav aria-label="Você está em">
      <ol className="pp-migalhas">
        {todos.map((item, i) =>
          i === todos.length - 1 ? (
            <li key={item.caminho} aria-current="page">
              <span>{item.nome}</span>
            </li>
          ) : (
            <li key={item.caminho}>
              <Link href={item.caminho}>{item.nome}</Link>
            </li>
          ),
        )}
      </ol>
    </nav>
  );
}

export function Secao({
  id,
  tom = "papel",
  eyebrow,
  titulo,
  intro,
  centro = true,
  colada = false,
  estreita = false,
  children,
}: {
  id?: string;
  tom?: "papel" | "quente" | "tinta";
  eyebrow?: string;
  titulo?: ReactNode;
  intro?: ReactNode;
  centro?: boolean;
  colada?: boolean;
  estreita?: boolean;
  children?: ReactNode;
}) {
  const idTitulo = id ? `${id}-titulo` : undefined;
  return (
    <section
      id={id}
      className={[
        "pp-sec",
        tom === "quente" ? "pp-sec--quente" : "",
        tom === "tinta" ? "pp-sec--tinta" : "",
        colada ? "pp-sec--colada" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-labelledby={titulo ? idTitulo : undefined}
    >
      <div className={`pp-wrap${estreita ? " pp-wrap--texto" : ""}`}>
        {titulo || eyebrow || intro ? (
          <header className={`pp-sec__cabeca${centro ? " pp-sec__cabeca--centro" : ""}`}>
            {eyebrow ? <p className="pp-eyebrow">{eyebrow}</p> : null}
            {titulo ? (
              <h2 id={idTitulo} className="pp-h2">
                {titulo}
              </h2>
            ) : null}
            {intro ? <p className="pp-lead">{intro}</p> : null}
          </header>
        ) : null}
        {children}
      </div>
    </section>
  );
}

/** Perguntas frequentes em <details>, com FAQPage para o Google. */
export function Faq({ itens }: { itens: ItemFaq[] }) {
  if (itens.length === 0) return null;
  return (
    <>
      <JsonLd data={schemaFaq(itens)} />
      <div className="pp-faq">
        {itens.map((item) => (
          <details key={item.pergunta} className="pp-faq__item">
            <summary>{item.pergunta}</summary>
            <p className="pp-faq__resposta">{item.resposta}</p>
          </details>
        ))}
      </div>
    </>
  );
}

export function CtaFaixa({
  titulo,
  texto,
  children,
}: {
  titulo: ReactNode;
  texto?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="pp-cta" aria-labelledby="pp-cta-titulo">
      <div className="pp-wrap">
        <div className="pp-cta__grade">
          <h2 id="pp-cta-titulo" className="pp-h2">
            {titulo}
          </h2>
          {texto ? <p className="pp-lead">{texto}</p> : null}
          <div className="pp-acoes">{children}</div>
        </div>
      </div>
    </section>
  );
}
