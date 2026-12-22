import { CardArtigo } from "@/components/artigos/card-artigo";
import { ContarVisita } from "@/components/artigos/contar-visita";
import { Diagnostico } from "@/components/landing/barbearia/diagnostico";
import "@/components/landing/barbearia/barbearia.css";
import { HeroPublico, PaginaPublica, Secao } from "@/components/publico/pagina-publica";
import { auth } from "@/lib/auth";
import { CATEGORIA_ARTIGO_LABEL, CATEGORIA_ARTIGO_LABEL_CURTO, hrefArtigo } from "@/lib/artigos";
import { CATEGORIA_SOLUCAO, hrefListagemArtigos } from "@/lib/artigos-publico";
import {
  montarConteudoComToc,
  publicarArtigosAgendadosVencidos,
  urlAbsolutaArtigo,
} from "@/lib/artigos-server";
import { prisma } from "@/lib/prisma";
import { metadataPublica, ORGANIZACAO_REF, schemaMigalhas, urlAbsoluta } from "@/lib/seo";
import type { Metadata } from "next";
import { draftMode } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

// Estática com ISR; rascunho só aparece com draft mode (prévia do admin).
export const revalidate = 300;

/** Nada pré-gerado no build: cada página é gerada no 1º acesso e fica em cache (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

const formatoData = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

const formatoDataHora = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

/** Publicado pra todo mundo; rascunho/agendado só na prévia do admin. */
const carregarArtigo = cache(async (slug: string) => {
  await publicarArtigosAgendadosVencidos();
  const artigo = await prisma.artigo.findUnique({ where: { slug } });
  if (!artigo) return null;
  if (artigo.status === "PUBLICADO") return artigo;
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;
  const session = await auth();
  return session?.user?.role === "SUPER_ADMIN" ? artigo : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const artigo = await carregarArtigo(slug);
  if (!artigo) return { title: "Artigo não encontrado | Poeira Tecnologia", robots: { index: false } };
  const imagem = urlAbsolutaArtigo(artigo.imagemCapa);
  return metadataPublica({
    titulo: `${artigo.titulo} | Poeira Tecnologia`,
    descricao: artigo.resumo,
    caminho: hrefArtigo(artigo.slug),
    tipo: "article",
    publicadoEm: artigo.publicadoEm,
    modificadoEm: artigo.atualizadoEm,
    secao: CATEGORIA_ARTIGO_LABEL[artigo.categoria],
    tags: artigo.tags,
    palavrasChave: artigo.tags,
    imagem: imagem
      ? { url: imagem, alt: artigo.imagemCapaAlt ?? artigo.titulo, width: 1600, height: 900 }
      : null,
    arte: { eyebrow: CATEGORIA_ARTIGO_LABEL[artigo.categoria], titulo: artigo.titulo },
    semIndice: artigo.status !== "PUBLICADO",
  });
}

export default async function ArtigoPage({ params }: Props) {
  const { slug } = await params;
  const artigo = await carregarArtigo(slug);
  if (!artigo) notFound();

  const publicado = artigo.status === "PUBLICADO";
  const relacionados = await prisma.artigo.findMany({
    where: { status: "PUBLICADO", categoria: artigo.categoria, NOT: { id: artigo.id } },
    orderBy: { publicadoEm: "desc" },
    take: 3,
    select: {
      slug: true,
      titulo: true,
      resumo: true,
      categoria: true,
      imagemCapa: true,
      imagemCapaAlt: true,
      imagemCapaCreditoAutor: true,
      imagemCapaCreditoLink: true,
      tempoLeitura: true,
    },
  });

  const { html, toc } = montarConteudoComToc(artigo.conteudo);
  const caminho = hrefArtigo(artigo.slug);
  const url = urlAbsoluta(caminho);
  const categoriaCurta = CATEGORIA_ARTIGO_LABEL_CURTO[artigo.categoria];
  const dataPublicacao = artigo.publicadoEm ?? artigo.atualizadoEm;
  const atualizado =
    artigo.publicadoEm && artigo.atualizadoEm.getTime() - artigo.publicadoEm.getTime() > 86_400_000;
  const solucao = CATEGORIA_SOLUCAO[artigo.categoria];
  const migalhas = [
    { nome: "Artigos", caminho: "/artigos" },
    { nome: categoriaCurta, caminho: hrefListagemArtigos(artigo.categoria) },
    { nome: artigo.titulo, caminho },
  ];
  const compartilhar = `https://wa.me/?text=${encodeURIComponent(`${artigo.titulo} ${url}`)}`;

  const schemas = publicado
    ? [
        schemaMigalhas(migalhas),
        {
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: artigo.titulo,
          description: artigo.resumo,
          image: urlAbsolutaArtigo(artigo.imagemCapa),
          datePublished: artigo.publicadoEm?.toISOString(),
          dateModified: artigo.atualizadoEm.toISOString(),
          author: ORGANIZACAO_REF,
          publisher: ORGANIZACAO_REF,
          mainEntityOfPage: { "@type": "WebPage", "@id": url },
          articleSection: CATEGORIA_ARTIGO_LABEL[artigo.categoria],
          keywords: artigo.tags.length ? artigo.tags.join(", ") : undefined,
          timeRequired: artigo.tempoLeitura ? `PT${artigo.tempoLeitura}M` : undefined,
          inLanguage: "pt-BR",
        },
      ]
    : [];

  return (
    <PaginaPublica schemas={schemas} tema="violeta">
      {publicado ? <ContarVisita slug={artigo.slug} /> : null}
      {!publicado ? (
        <div
          role="status"
          style={{
            position: "relative",
            zIndex: 1,
            padding: "96px 16px 12px",
            background: "#fbbf24",
            color: "#451a03",
            fontWeight: 700,
            textAlign: "center",
          }}
        >
          {artigo.status === "AGENDADO" && artigo.agendadoPara
            ? `Prévia: agendado para ${formatoDataHora.format(artigo.agendadoPara)}. Só admins veem.`
            : "Prévia de rascunho. Só admins veem."}
        </div>
      ) : null}

      <HeroPublico
        compacto
        migalhas={migalhas}
        eyebrow={CATEGORIA_ARTIGO_LABEL[artigo.categoria]}
        titulo={artigo.titulo}
        tituloLongo
        sub={artigo.resumo}
      >
        <p className="pp-hero__nota">
          {artigo.tempoLeitura ? `${artigo.tempoLeitura} min de leitura · ` : ""}
          <time dateTime={dataPublicacao.toISOString()}>{formatoData.format(dataPublicacao)}</time>
          {atualizado ? (
            <>
              {" · atualizado em "}
              <time dateTime={artigo.atualizadoEm.toISOString()}>
                {formatoData.format(artigo.atualizadoEm)}
              </time>
            </>
          ) : null}
        </p>
      </HeroPublico>

      <article className="pp-sec pp-sec--colada" aria-labelledby="pp-hero-titulo">
        <div className="pp-wrap">
          {artigo.imagemCapa ? (
            <div className="pp-artigo-capa">
              <Image
                src={artigo.imagemCapa}
                alt={artigo.imagemCapaAlt ?? ""}
                fill
                priority
                sizes="(max-width: 1100px) 100vw, 1040px"
              />
            </div>
          ) : null}
          {artigo.imagemCapa && artigo.imagemCapaCreditoAutor ? (
            <p className="pp-credito-foto" style={{ marginTop: 8, fontSize: 13, opacity: 0.7 }}>
              Foto:{" "}
              {artigo.imagemCapaCreditoLink ? (
                <a href={artigo.imagemCapaCreditoLink} target="_blank" rel="noopener noreferrer">
                  {artigo.imagemCapaCreditoAutor}
                </a>
              ) : (
                artigo.imagemCapaCreditoAutor
              )}
            </p>
          ) : null}

          <div className="pp-doc" style={{ marginTop: artigo.imagemCapa ? 48 : 0 }}>
            {toc.length >= 3 ? (
              <nav aria-label="Neste artigo" className="pp-sumario">
                <p className="pp-sumario__titulo">Neste artigo</p>
                <ol>
                  {toc.map((item) => (
                    <li key={item.id} className={item.nivel === 3 ? "pp-sumario__sub" : undefined}>
                      <a href={`#${item.id}`}>{item.texto}</a>
                    </li>
                  ))}
                </ol>
              </nav>
            ) : (
              <span />
            )}

            <div className="pp-doc__texto" style={{ display: "grid", gap: 48 }}>
              <div className="pp-prosa" dangerouslySetInnerHTML={{ __html: html }} />

              <div className="pp-acoes" style={{ borderTop: "1px solid var(--line-light)", paddingTop: 24 }}>
                <span className="pp-muted">Útil? Manda pra quem precisa:</span>
                <a href={compartilhar} target="_blank" rel="noopener noreferrer" className="pp-btn pp-btn--whats">
                  Compartilhar no WhatsApp
                </a>
              </div>

              {artigo.categoria === "BARBEARIA" ? (
                <aside
                  aria-labelledby="diagnostico-artigo-titulo"
                  className="lpb lpb-light overflow-hidden rounded-2xl [&_.lpb-sec]:pt-8"
                >
                  <div className="px-5 pt-10 text-center sm:px-10 sm:pt-12">
                    <h2 id="diagnostico-artigo-titulo" className="lpb-h2">
                      Quanto sua barbearia lucra de verdade?
                    </h2>
                    <p className="mt-3 text-[var(--on-light-2)]">
                      Descubra em 2 minutos. Gratuito, sem cadastro.
                    </p>
                  </div>
                  <Diagnostico origem={`artigo-${artigo.slug}`} />
                </aside>
              ) : (
                <aside className="pp-selo" aria-labelledby="solucao-titulo">
                  <p className="pp-eyebrow">Poeira Tecnologia</p>
                  <h2 id="solucao-titulo" className="pp-h3" style={{ fontSize: "1.5rem" }}>
                    {solucao.titulo}
                  </h2>
                  <p className="pp-muted">{solucao.texto}</p>
                  <div className="pp-acoes">
                    <Link href={solucao.href} className="pp-btn">
                      {solucao.botao}
                    </Link>
                  </div>
                </aside>
              )}
            </div>
          </div>
        </div>
      </article>

      {relacionados.length > 0 ? (
        <Secao
          id="relacionados"
          tom="quente"
          eyebrow={`Mais sobre ${categoriaCurta.toLowerCase()}`}
          titulo="Continue lendo"
        >
          <ul className="pp-grade pp-grade--3">
            {relacionados.map((r) => (
              <CardArtigo key={r.slug} artigo={r} />
            ))}
          </ul>
        </Secao>
      ) : null}
    </PaginaPublica>
  );
}
