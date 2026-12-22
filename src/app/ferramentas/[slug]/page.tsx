import { FerramentaChangelog } from "@/components/ferramentas/ferramenta-changelog";
import { FerramentaEstrelas } from "@/components/ferramentas/ferramenta-estrelas";
import { FerramentaGaleria } from "@/components/ferramentas/ferramenta-galeria";
import {
  FerramentaAcaoPrincipal,
  FerramentaAvaliar,
  FerramentaDownloads,
  FerramentaEstadoProvider,
  VideoSobDemanda,
} from "@/components/ferramentas/ferramenta-publica";
import { CardFerramenta } from "@/components/ferramentas/card-ferramenta";
import { MarkdownPublico } from "@/components/publico/markdown";
import {
  CtaFaixa,
  Faq,
  HeroPublico,
  PaginaPublica,
  Secao,
} from "@/components/publico/pagina-publica";
import { downloadsDaFerramenta, ferramentaEhGratuita } from "@/lib/ferramentas";
import { categoriaFerramentaLabel, ferramentaEmBreve } from "@/lib/ferramentas-publico";
import { formatarData, formatarMoeda } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  metadataPublica,
  ORGANIZACAO_REF,
  resumir,
  schemaMigalhas,
  textoPuro,
  urlAbsoluta,
  urlOgItem,
  type ItemFaq,
} from "@/lib/seo";
import { getVideoEmbedUrl, getVideoThumbnailUrl } from "@/lib/video-embed";
import { BookOpen, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

// Estática com ISR: o admin revalida ao salvar; o "já comprou" vem no navegador.
export const revalidate = 300;

/** Nada pré-gerado no build: cada página é gerada no 1º acesso e fica em cache (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

const buscarFerramenta = cache(async (slug: string) =>
  prisma.ferramenta.findFirst({
    where: { slug, ativa: true },
    include: {
      versoes: { orderBy: { criadoEm: "desc" } },
      avaliacoes: {
        orderBy: { criadaEm: "desc" },
        include: { account: { select: { nome: true } } },
      },
    },
  }),
);

function descricaoMeta(f: { nome: string; descricaoCurta: string | null; descricao: string }) {
  return resumir(f.descricaoCurta?.trim() || textoPuro(f.descricao) || f.nome);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const f = await buscarFerramenta(slug);
  if (!f) return { title: "Ferramenta não encontrada | Poeira Tecnologia", robots: { index: false } };
  return metadataPublica({
    titulo: `${f.nome} | Ferramentas Poeira Tecnologia`,
    descricao: descricaoMeta(f),
    caminho: `/ferramentas/${f.slug}`,
    imagem: {
      url: urlOgItem("ferramenta", f.slug, f.atualizadoEm),
      alt: f.nome,
      width: 1200,
      height: 630,
    },
    palavrasChave: f.tags,
  });
}

function montarFaq(gratuita: boolean, temDocumentacao: boolean): ItemFaq[] {
  return [
    gratuita
      ? {
          pergunta: "É grátis mesmo?",
          resposta:
            "Sim. Você só precisa de uma conta Poeira Tecnologia: a ferramenta fica liberada na sua conta na hora, sem cartão.",
        }
      : {
          pergunta: "Tem mensalidade?",
          resposta:
            "Não. É pagamento único pelo Mercado Pago. Depois da confirmação, o acesso é seu de forma permanente.",
        },
    {
      pergunta: "Como eu recebo a ferramenta?",
      resposta:
        "Depois da confirmação, os arquivos ficam em Minhas ferramentas, na sua conta, e também nesta página, no bloco de downloads.",
    },
    {
      pergunta: "As atualizações estão incluídas?",
      resposta:
        "Estão. Toda versão nova publicada fica disponível pra quem já comprou, sem pagar de novo. O histórico de versões fica nesta página.",
    },
    ...(temDocumentacao
      ? [
          {
            pergunta: "Tem guia de instalação?",
            resposta:
              "Tem. A documentação completa (instalação, configuração e uso) está aberta nesta página, antes mesmo da compra.",
          },
        ]
      : []),
    {
      pergunta: "E se a ferramenta vier com defeito?",
      resposta:
        "Você fala com a gente e a gente resolve. Havendo vício ou defeito comprovado, vale o reembolso previsto no Código de Defesa do Consumidor, como dizem os Termos de Uso.",
    },
  ];
}

export default async function FerramentaDetalhePage({ params }: Props) {
  const { slug } = await params;
  const f = await buscarFerramenta(slug);
  if (!f) notFound();

  const preco = f.preco.toString();
  const gratuita = ferramentaEhGratuita(preco);
  const emBreve = ferramentaEmBreve(f);
  const downloads = downloadsDaFerramenta(f.downloadsJson);
  const categoria = categoriaFerramentaLabel(f.categoria);
  const total = f.avaliacoes.length;
  const notaMedia = total > 0 ? f.avaliacoes.reduce((s, a) => s + a.nota, 0) / total : null;
  const embed = f.videoUrl ? getVideoEmbedUrl(f.videoUrl) : null;
  const caminho = `/ferramentas/${f.slug}`;
  const faq = montarFaq(gratuita, Boolean(f.documentacao));

  const relacionadas = await prisma.ferramenta.findMany({
    where: { ativa: true, NOT: { id: f.id } },
    orderBy: [{ destaque: "desc" }, { atualizadoEm: "desc" }],
    take: 3,
    select: {
      id: true,
      nome: true,
      slug: true,
      descricaoCurta: true,
      preco: true,
      imagemCapa: true,
      badge: true,
      categoria: true,
      statusPublicacao: true,
    },
  });

  const beneficios = [
    gratuita ? "Liberada na hora na sua conta" : "Pagamento único, sem mensalidade",
    "Código-fonte completo",
    "Atualizações futuras incluídas",
    ...(f.documentacao ? ["Documentação completa"] : []),
    ...(downloads.length ? [`${downloads.length} ${downloads.length === 1 ? "arquivo" : "arquivos"} pra baixar`] : []),
    "Suporte da equipe Poeira Tecnologia",
  ];

  const schemas = [
    schemaMigalhas([
      { nome: "Ferramentas", caminho: "/ferramentas" },
      { nome: f.nome, caminho },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: f.nome,
      description: descricaoMeta(f),
      sku: f.slug,
      url: urlAbsoluta(caminho),
      image: f.imagemCapa ? urlAbsoluta(f.imagemCapa) : urlAbsoluta(urlOgItem("ferramenta", f.slug, f.atualizadoEm)),
      category: categoria,
      brand: { "@type": "Brand", name: "Poeira Tecnologia" },
      ...(f.tags.length ? { keywords: f.tags.join(", ") } : {}),
      offers: {
        "@type": "Offer",
        price: Number(preco).toFixed(2),
        priceCurrency: "BRL",
        availability: emBreve ? "https://schema.org/PreOrder" : "https://schema.org/InStock",
        url: urlAbsoluta(caminho),
        seller: ORGANIZACAO_REF,
      },
      ...(notaMedia != null
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: notaMedia.toFixed(1),
              reviewCount: total,
              bestRating: 5,
              worstRating: 1,
            },
            review: f.avaliacoes.slice(0, 5).map((a) => ({
              "@type": "Review",
              author: { "@type": "Person", name: a.account.nome },
              datePublished: a.criadaEm.toISOString().slice(0, 10),
              reviewRating: { "@type": "Rating", ratingValue: a.nota, bestRating: 5 },
              ...(a.comentario ? { reviewBody: a.comentario } : {}),
            })),
          }
        : {}),
    },
  ];

  const precoTexto = gratuita ? "Grátis" : formatarMoeda(preco);

  return (
    <PaginaPublica schemas={schemas} tema="ambar">
      <FerramentaEstadoProvider slug={f.slug}>
        <HeroPublico
          migalhas={[
            { nome: "Ferramentas", caminho: "/ferramentas" },
            { nome: f.nome, caminho },
          ]}
          eyebrow={emBreve ? `${categoria} · em breve` : categoria}
          titulo={f.nome}
          tituloLongo={f.nome.length > 34}
          sub={f.descricaoCurta ?? undefined}
          aside={
            <div
              style={{
                position: "relative",
                aspectRatio: "16 / 9",
                overflow: "hidden",
                borderRadius: 20,
                border: "1px solid var(--line-dark)",
                background:
                  "radial-gradient(ellipse 70% 70% at 80% 10%, color-mix(in srgb, var(--hot) 30%, transparent), transparent 70%), var(--ink-2)",
                boxShadow: "0 30px 80px -30px rgba(0,0,0,0.7)",
              }}
            >
              {f.imagemCapa ? (
                <Image
                  src={f.imagemCapa}
                  alt={`Tela da ferramenta ${f.nome}`}
                  fill
                  priority
                  sizes="(max-width: 960px) 100vw, 520px"
                  style={{ objectFit: "cover" }}
                />
              ) : (
                <span className="pp-card__midia-vazia">{f.nome}</span>
              )}
            </div>
          }
        >
          {notaMedia != null ? (
            <p style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--on-dark-2)" }}>
              <FerramentaEstrelas nota={notaMedia} />
              <span>
                {notaMedia.toFixed(1)} · {total} {total === 1 ? "avaliação" : "avaliações"}
              </span>
            </p>
          ) : null}
          <p style={{ fontFamily: "var(--f-display)", fontSize: "2rem", fontWeight: 800 }}>
            {precoTexto}
            {!gratuita ? (
              <span style={{ marginLeft: 10, fontSize: "1rem", fontWeight: 600, color: "var(--on-dark-2)" }}>
                pagamento único
              </span>
            ) : null}
          </p>
          <div className="pp-acoes">
            <FerramentaAcaoPrincipal
              slug={f.slug}
              gratuita={gratuita}
              emBreve={emBreve}
              className="pp-btn pp-btn--grande"
            />
            {f.linkPublico ? (
              <a
                href={f.linkPublico}
                target="_blank"
                rel="noopener noreferrer"
                className="pp-btn pp-btn--fantasma pp-btn--grande"
              >
                Ver funcionando <ExternalLink aria-hidden size={18} />
              </a>
            ) : f.documentacao ? (
              <Link href={`${caminho}/docs`} className="pp-btn pp-btn--fantasma pp-btn--grande">
                Ler a documentação
              </Link>
            ) : null}
          </div>
        </HeroPublico>

        <section className="pp-sec" aria-label={`Detalhes de ${f.nome}`}>
          <div className="pp-wrap">
            <div className="pp-item">
              <div className="pp-item__principal">
                {embed ? (
                  <VideoSobDemanda
                    embed={embed}
                    capa={getVideoThumbnailUrl(f.videoUrl ?? "")}
                    titulo={`Vídeo: ${f.nome}`}
                  />
                ) : null}

                {f.descricao.trim() ? (
                  <section aria-labelledby="sobre-ferramenta">
                    <h2 id="sobre-ferramenta" className="pp-h2 pp-item__h">
                      O que você recebe
                    </h2>
                    <MarkdownPublico conteudo={f.descricao} />
                  </section>
                ) : null}

                {f.galeria.length > 0 ? (
                  <FerramentaGaleria imagens={f.galeria} nome={f.nome} />
                ) : null}

                {f.tags.length > 0 ? (
                  <ul className="pp-chips" style={{ flexWrap: "wrap" }} aria-label="Assuntos">
                    {f.tags.map((t) => (
                      <li key={t}>
                        <Link
                          href={`/ferramentas?busca=${encodeURIComponent(t)}`}
                          className="pp-chip"
                        >
                          {t}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {downloads.length > 0 ? (
                  <section aria-labelledby="downloads">
                    <h2 id="downloads" className="pp-h2 pp-item__h">
                      Arquivos
                    </h2>
                    <FerramentaDownloads slug={f.slug} downloads={downloads} />
                  </section>
                ) : null}

                {f.documentacao ? (
                  <Link href={`${caminho}/docs`} className="pp-card pp-card--link" style={{ flexDirection: "row", alignItems: "center", gap: 16, textDecoration: "none" }}>
                    <span className="pp-icone">
                      <BookOpen aria-hidden size={22} />
                    </span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span className="pp-card__titulo" style={{ display: "block" }}>
                        Documentação completa
                      </span>
                      <span className="pp-card__texto">Instalação, configuração e uso, passo a passo.</span>
                    </span>
                    <span className="pp-card__mais" aria-hidden>
                      →
                    </span>
                  </Link>
                ) : null}

                {f.versoes.length > 0 ? (
                  <FerramentaChangelog
                    versoes={f.versoes.map((v) => ({
                      id: v.id,
                      versao: v.versao,
                      changelog: v.changelog,
                      criadoEm: v.criadoEm.toISOString(),
                    }))}
                  />
                ) : null}

                <section aria-labelledby="avaliacoes">
                  <h2 id="avaliacoes" className="pp-h2 pp-item__h">
                    Avaliações
                  </h2>
                  {notaMedia != null ? (
                    <p style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
                      <FerramentaEstrelas nota={notaMedia} tamanho="lg" />
                      <strong style={{ fontSize: "1.25rem" }}>{notaMedia.toFixed(1)}</strong>
                      <span className="pp-muted">
                        {total} {total === 1 ? "avaliação" : "avaliações"} de quem comprou
                      </span>
                    </p>
                  ) : (
                    <p className="pp-muted" style={{ marginBottom: 20 }}>
                      Ainda sem avaliações. Quem compra pode avaliar aqui.
                    </p>
                  )}
                  <FerramentaAvaliar slug={f.slug} />
                  {total > 0 ? (
                    <ul className="pp-grade" style={{ marginTop: 20 }}>
                      {f.avaliacoes.map((a) => (
                        <li key={a.id} className="pp-card">
                          <p style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                            <strong>{a.account.nome}</strong>
                            <span className="pp-muted" style={{ fontSize: "0.9375rem" }}>
                              {formatarData(a.criadaEm)}
                            </span>
                          </p>
                          <FerramentaEstrelas nota={a.nota} tamanho="sm" />
                          {a.comentario ? <p className="pp-card__texto">{a.comentario}</p> : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>

                <section aria-labelledby="perguntas">
                  <h2 id="perguntas" className="pp-h2 pp-item__h">
                    Perguntas frequentes
                  </h2>
                  <Faq itens={faq} />
                </section>
              </div>

              <aside className="pp-item__lateral" aria-label="Comprar">
                <div className="pp-card pp-compra">
                  <p className="pp-card__titulo">{f.nome}</p>
                  <p className="pp-compra__preco">{precoTexto}</p>
                  <p className="pp-muted" style={{ fontSize: "0.9375rem" }}>
                    {gratuita ? "Acesso imediato, sem cartão." : "Pagamento único pelo Mercado Pago."}
                  </p>
                  <FerramentaAcaoPrincipal slug={f.slug} gratuita={gratuita} emBreve={emBreve} />
                  {f.linkPublico ? (
                    <a
                      href={f.linkPublico}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pp-btn pp-btn--tinta pp-btn--largo"
                    >
                      Ver funcionando <ExternalLink aria-hidden size={18} />
                    </a>
                  ) : null}
                  <ul className="pp-checks" style={{ marginTop: 8, fontSize: "1rem" }}>
                    {beneficios.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {relacionadas.length > 0 ? (
          <Secao id="relacionadas" tom="quente" eyebrow="Veja também" titulo="Outras ferramentas">
            <ul className="pp-grade pp-grade--3">
              {relacionadas.map((r) => (
                <CardFerramenta key={r.id} f={r} />
              ))}
            </ul>
          </Secao>
        ) : null}

        <CtaFaixa
          titulo="Precisa de algo feito sob medida?"
          texto="Se nenhuma ferramenta pronta resolve, a Poeira Tecnologia desenvolve pra você: sistema, site ou aplicativo."
        >
          <Link href="/servicos" className="pp-btn pp-btn--grande">
            Ver serviços sob medida
          </Link>
          <Link href="/ferramentas" className="pp-btn pp-btn--fantasma pp-btn--grande">
            Todas as ferramentas
          </Link>
        </CtaFaixa>

        <div className="pp-barra" role="region" aria-label="Comprar">
          <p style={{ minWidth: 0 }}>
            <strong style={{ display: "block", fontFamily: "var(--f-display)", fontSize: "1.25rem" }}>
              {precoTexto}
            </strong>
            <span style={{ fontSize: "0.875rem", color: "var(--on-dark-2)" }}>
              {gratuita ? "Acesso imediato" : "Pagamento único"}
            </span>
          </p>
          <FerramentaAcaoPrincipal slug={f.slug} gratuita={gratuita} emBreve={emBreve} className="pp-btn" />
        </div>
        <div className="pp-barra__espaco" aria-hidden />
      </FerramentaEstadoProvider>
    </PaginaPublica>
  );
}
