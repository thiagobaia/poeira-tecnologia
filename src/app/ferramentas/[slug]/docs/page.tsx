import { MarkdownPublico } from "@/components/publico/markdown";
import { HeroPublico, PaginaPublica } from "@/components/publico/pagina-publica";
import { extrairToc } from "@/lib/markdown-toc";
import { prisma } from "@/lib/prisma";
import { metadataPublica, schemaMigalhas, textoPuro, urlAbsoluta, urlOgItem } from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

export const revalidate = 300;

/** Nada pré-gerado no build: cada página é gerada no 1º acesso e fica em cache (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

const buscar = cache(async (slug: string) =>
  prisma.ferramenta.findFirst({
    where: { slug, ativa: true },
    select: {
      nome: true,
      slug: true,
      descricaoCurta: true,
      documentacao: true,
      atualizadoEm: true,
    },
  }),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const f = await buscar(slug);
  if (!f?.documentacao) return { title: "Documentação | Poeira Tecnologia", robots: { index: false } };
  return metadataPublica({
    titulo: `Documentação: ${f.nome} | Poeira Tecnologia`,
    descricao: `Guia de instalação, configuração e uso de ${f.nome}. ${textoPuro(f.documentacao)}`,
    caminho: `/ferramentas/${f.slug}/docs`,
    imagem: { url: urlOgItem("ferramenta", f.slug, f.atualizadoEm), alt: f.nome },
  });
}

export default async function FerramentaDocsPage({ params }: Props) {
  const { slug } = await params;
  const f = await buscar(slug);
  if (!f) notFound();
  if (!f.documentacao) redirect(`/ferramentas/${slug}`);

  const toc = extrairToc(f.documentacao);
  const caminho = `/ferramentas/${f.slug}`;
  const migalhas = [
    { nome: "Ferramentas", caminho: "/ferramentas" },
    { nome: f.nome, caminho },
    { nome: "Documentação", caminho: `${caminho}/docs` },
  ];
  const schemas = [
    schemaMigalhas(migalhas),
    {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: `Documentação: ${f.nome}`,
      url: urlAbsoluta(`${caminho}/docs`),
      dateModified: f.atualizadoEm.toISOString(),
      inLanguage: "pt-BR",
      author: { "@type": "Organization", name: "Poeira Tecnologia" },
    },
  ];

  return (
    <PaginaPublica schemas={schemas} tema="ambar">
      <HeroPublico
        compacto
        migalhas={migalhas}
        eyebrow="Documentação"
        titulo={f.nome}
        sub={f.descricaoCurta ?? undefined}
      >
        <div className="pp-acoes">
          <Link href={caminho} className="pp-btn">
            Ver a ferramenta
          </Link>
        </div>
      </HeroPublico>
      <section className="pp-sec pp-sec--colada" aria-label="Documentação">
        <div className="pp-wrap">
          <div className="pp-doc">
            {toc.length > 0 ? (
              <nav aria-label="Sumário" className="pp-sumario">
                <p className="pp-sumario__titulo">Nesta página</p>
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
            <MarkdownPublico conteudo={f.documentacao} className="pp-doc__texto" />
          </div>
        </div>
      </section>
    </PaginaPublica>
  );
}
