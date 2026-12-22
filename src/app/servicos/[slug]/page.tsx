import { CardServico } from "@/components/servicos/card-servico";
import { ServicoIcone } from "@/components/servicos/servico-icone";
import { ServicoOrcamento } from "@/components/servicos/servico-orcamento";
import { MarkdownPublico } from "@/components/publico/markdown";
import {
  CtaFaixa,
  Faq,
  HeroPublico,
  PaginaPublica,
  Secao,
} from "@/components/publico/pagina-publica";
import { prisma } from "@/lib/prisma";
import { contatoWhatsappPlataforma, parseFaqsJson } from "@/lib/servicos-plataforma";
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
import { buildWhatsAppLink } from "@/lib/whatsapp";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

// Estática com ISR: o admin revalida ao salvar.
export const revalidate = 300;

/** Nada pré-gerado no build: cada página é gerada no 1º acesso e fica em cache (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

const buscarServico = cache(async (slug: string) =>
  prisma.servicoPlataforma.findFirst({ where: { slug, ativo: true } }),
);

/** Texto cadastrado com quebras simples vira parágrafo/linha no markdown. */
function comQuebras(texto: string): string {
  return texto.replace(/\r\n/g, "\n").replace(/([^\n])\n(?!\n)/g, "$1  \n");
}

function descricaoMeta(s: { nome: string; descricaoCurta: string | null; descricao: string }) {
  return resumir(s.descricaoCurta?.trim() || textoPuro(s.descricao) || s.nome);
}

const FAQ_PADRAO: ItemFaq[] = [
  {
    pergunta: "Quanto custa?",
    resposta:
      "O valor depende do escopo. Você descreve o que precisa e recebe uma proposta com o que entra, o prazo e o valor, sem custo.",
  },
  {
    pergunta: "Quando o projeto começa?",
    resposta: "Depois que você aprova a proposta. Nada é cobrado antes disso.",
  },
  {
    pergunta: "Preciso entender de tecnologia?",
    resposta: "Não. Você explica o problema do seu jeito e a parte técnica fica com a gente.",
  },
];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = await buscarServico(slug);
  if (!s) return { title: "Serviço não encontrado | Poeira Tecnologia", robots: { index: false } };
  return metadataPublica({
    titulo: `${s.nome} sob medida | Poeira Tecnologia`,
    descricao: descricaoMeta(s),
    caminho: `/servicos/${s.slug}`,
    imagem: { url: urlOgItem("servico", s.slug, s.atualizadoEm), alt: s.nome },
  });
}

export default async function ServicoDetalhePage({ params }: Props) {
  const { slug } = await params;
  const s = await buscarServico(slug);
  if (!s) notFound();

  const caminho = `/servicos/${s.slug}`;
  const faqsCadastradas = parseFaqsJson(s.faqs);
  const faq = faqsCadastradas.length > 0 ? faqsCadastradas : FAQ_PADRAO;
  const whatsapp = contatoWhatsappPlataforma();
  const linkWhats = whatsapp
    ? buildWhatsAppLink(whatsapp, `Olá! Tenho interesse no serviço ${s.nome}.`)
    : null;

  const outros = await prisma.servicoPlataforma.findMany({
    where: { ativo: true, NOT: { id: s.id } },
    orderBy: [{ destaque: "desc" }, { ordem: "asc" }],
    take: 3,
    select: {
      id: true,
      nome: true,
      slug: true,
      descricaoCurta: true,
      icone: true,
      imagemCapa: true,
      destaque: true,
    },
  });

  const schemas = [
    schemaMigalhas([
      { nome: "Serviços", caminho: "/servicos" },
      { nome: s.nome, caminho },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: s.nome,
      serviceType: s.nome,
      description: descricaoMeta(s),
      url: urlAbsoluta(caminho),
      image: urlAbsoluta(urlOgItem("servico", s.slug, s.atualizadoEm)),
      provider: ORGANIZACAO_REF,
      areaServed: { "@type": "Country", name: "Brasil" },
      availableLanguage: "pt-BR",
    },
  ];

  return (
    <PaginaPublica schemas={schemas} tema="azul">
      <HeroPublico
        migalhas={[
          { nome: "Serviços", caminho: "/servicos" },
          { nome: s.nome, caminho },
        ]}
        eyebrow="Serviço sob medida"
        titulo={s.nome}
        tituloLongo={s.nome.length > 34}
        sub={s.descricaoCurta ?? undefined}
        aside={
          <div
            style={{
              position: "relative",
              aspectRatio: "16 / 10",
              overflow: "hidden",
              borderRadius: 20,
              border: "1px solid var(--line-dark)",
              background:
                "radial-gradient(ellipse 70% 70% at 80% 10%, color-mix(in srgb, var(--hot) 30%, transparent), transparent 70%), var(--ink-2)",
              display: "grid",
              placeItems: "center",
              color: "var(--hot)",
            }}
          >
            {s.imagemCapa ? (
              <Image
                src={s.imagemCapa}
                alt={`Exemplo de ${s.nome}`}
                fill
                priority
                sizes="(max-width: 960px) 100vw, 520px"
                style={{ objectFit: "cover" }}
              />
            ) : (
              <ServicoIcone nome={s.icone} className="h-20 w-20" />
            )}
          </div>
        }
      >
        <div className="pp-acoes">
          <Link href="#orcamento" className="pp-btn pp-btn--grande">
            Pedir orçamento grátis
          </Link>
          {linkWhats ? (
            <a
              href={linkWhats}
              target="_blank"
              rel="noopener noreferrer"
              className="pp-btn pp-btn--fantasma pp-btn--grande"
            >
              Falar no WhatsApp
            </a>
          ) : null}
        </div>
        <p className="pp-hero__nota">Valor a combinar · escopo, prazo e valor aprovados por você antes de começar</p>
      </HeroPublico>

      <section className="pp-sec" aria-label={`Detalhes de ${s.nome}`}>
        <div className="pp-wrap">
          <div className="pp-item">
            <div className="pp-item__principal">
              {s.descricao.trim() ? (
                <section aria-labelledby="sobre-servico">
                  <h2 id="sobre-servico" className="pp-h2 pp-item__h">
                    O que está incluído
                  </h2>
                  <MarkdownPublico conteudo={comQuebras(s.descricao)} />
                </section>
              ) : null}

              {s.casesExemplos?.trim() ? (
                <section aria-labelledby="cases">
                  <h2 id="cases" className="pp-h2 pp-item__h">
                    Exemplos e cases
                  </h2>
                  <MarkdownPublico conteudo={comQuebras(s.casesExemplos)} />
                </section>
              ) : null}

              <section aria-labelledby="processo">
                <h2 id="processo" className="pp-h2 pp-item__h">
                  Como a gente trabalha
                </h2>
                <ol className="pp-passos" style={{ ["--passos" as string]: 3 }}>
                  <li className="pp-passo">
                    <h3 className="pp-h3">Você conta</h3>
                    <p className="pp-muted">O que precisa, pra quem e se tem prazo.</p>
                  </li>
                  <li className="pp-passo">
                    <h3 className="pp-h3">Você aprova</h3>
                    <p className="pp-muted">Escopo, prazo e valor por escrito, antes de começar.</p>
                  </li>
                  <li className="pp-passo">
                    <h3 className="pp-h3">A gente entrega</h3>
                    <p className="pp-muted">No combinado, com você acompanhando.</p>
                  </li>
                </ol>
              </section>

              <section aria-labelledby="perguntas">
                <h2 id="perguntas" className="pp-h2 pp-item__h">
                  Perguntas frequentes
                </h2>
                <Faq itens={faq} />
              </section>
            </div>

            <aside className="pp-item__lateral" aria-label="Orçamento">
              <div className="pp-card pp-compra">
                <p className="pp-card__titulo">{s.nome}</p>
                <p className="pp-compra__preco" style={{ fontSize: "1.75rem" }}>
                  Valor a combinar
                </p>
                <ul className="pp-checks" style={{ fontSize: "1rem" }}>
                  <li>Orçamento sem custo</li>
                  <li>Escopo e prazo antes de começar</li>
                  <li>Pagamento pelo Mercado Pago</li>
                </ul>
                <Link href="#orcamento" className="pp-btn pp-btn--largo">
                  Pedir orçamento
                </Link>
                {linkWhats ? (
                  <a
                    href={linkWhats}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pp-btn pp-btn--whats pp-btn--largo"
                  >
                    Falar no WhatsApp
                  </a>
                ) : null}
              </div>
            </aside>
          </div>
        </div>
      </section>

      <Secao
        id="orcamento"
        tom="tinta"
        eyebrow="Orçamento grátis"
        titulo={`Conte o que você precisa em ${s.nome.toLowerCase()}.`}
        intro="Leva dois minutos. A resposta chega com o caminho, o prazo e o valor."
        estreita
      >
        <ServicoOrcamento servicoId={s.id} servicoNome={s.nome} />
      </Secao>

      {outros.length > 0 ? (
        <Secao id="outros" tom="quente" eyebrow="Veja também" titulo="Outros serviços">
          <ul className="pp-grade pp-grade--3">
            {outros.map((o) => (
              <CardServico key={o.id} s={o} />
            ))}
          </ul>
        </Secao>
      ) : null}

      <CtaFaixa
        titulo="Prefere começar com algo pronto?"
        texto="Na vitrine de ferramentas tem aplicativos e templates que você compra uma vez e usa hoje."
      >
        <Link href="/ferramentas" className="pp-btn pp-btn--grande">
          Ver ferramentas prontas
        </Link>
      </CtaFaixa>

      <div className="pp-barra" role="region" aria-label="Orçamento">
        <p style={{ minWidth: 0 }}>
          <strong style={{ display: "block", fontFamily: "var(--f-display)", fontSize: "1.125rem" }}>
            Orçamento grátis
          </strong>
          <span style={{ fontSize: "0.875rem", color: "var(--on-dark-2)" }}>Valor a combinar</span>
        </p>
        <Link href="#orcamento" className="pp-btn">
          Pedir orçamento
        </Link>
      </div>
      <div className="pp-barra__espaco" aria-hidden />
    </PaginaPublica>
  );
}
