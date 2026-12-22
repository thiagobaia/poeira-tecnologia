import { CardArtigo } from "@/components/artigos/card-artigo";
import {
  CtaFaixa,
  HeroPublico,
  PaginaPublica,
  Secao,
  type FotoPublica,
} from "@/components/publico/pagina-publica";
import {
  ARTIGOS_POR_PAGINA,
  CATEGORIAS_ARTIGO,
  CATEGORIA_ARTIGO_LABEL_CURTO,
  type CategoriaArtigoValue,
} from "@/lib/artigos";
import {
  CATEGORIA_SEO,
  CATEGORIA_SOLUCAO,
  hrefListagemArtigos,
} from "@/lib/artigos-publico";
import { publicarArtigosAgendadosVencidos } from "@/lib/artigos-server";
import { prisma } from "@/lib/prisma";
import { metadataPublica, schemaMigalhas, urlAbsoluta, type Migalha } from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

const TITULO_GERAL = "Artigos sobre gestão de negócios locais | Poeira Tecnologia";
const H1_GERAL = "Gestão na prática pro seu negócio";
const DESCRICAO_GERAL =
  "Artigos práticos pra barbearia, pet shop e estética: agenda cheia, comissão certa, preço que dá lucro e cliente que volta. Sem enrolação.";

/** Gente de verdade de cada segmento no topo da listagem. */
const FOTOS: Record<CategoriaArtigoValue | "TODOS", FotoPublica[]> = {
  TODOS: [
    { src: "/home/fotos/barbearia.webp", alt: "Barbeiro cortando o cabelo de um cliente", legenda: "Barbearia" },
    { src: "/home/fotos/petshop.webp", alt: "Profissional de banho e tosa cuidando de um cachorro", legenda: "Pet shop" },
    { src: "/publico/fotos/artigos/leitora.webp", alt: "Mulher lendo no tablet", legenda: "Gestão" },
    { src: "/home/fotos/estetica.webp", alt: "Profissional de estética atendendo uma cliente", legenda: "Estética" },
  ],
  BARBEARIA: [
    { src: "/home/fotos/barbearia.webp", alt: "Barbeiro cortando o cabelo de um cliente", legenda: "No atendimento" },
    { src: "/landing/barbearia/fotos/quiz.webp", alt: "Barbeiro sorrindo com a tesoura na mão", legenda: "Dono de barbearia" },
    { src: "/publico/fotos/artigos/barbeiro.webp", alt: "Barbeiro olhando o celular dentro da barbearia", legenda: "Na gestão" },
  ],
  PETSHOP: [
    { src: "/landing/petshop/fotos/hero-1-a.webp", alt: "Profissional secando e escovando um cachorro", legenda: "Banho e tosa" },
    { src: "/landing/petshop/fotos/hero-2-a.webp", alt: "Passeador com quatro cachorros na coleira", legenda: "Dog walker" },
    { src: "/landing/petshop/fotos/hero-3-a.webp", alt: "Cachorros juntos no pátio de uma creche", legenda: "Creche e hotel" },
    { src: "/home/fotos/petshop.webp", alt: "Profissional de pet shop cuidando de um cachorro", legenda: "Pet shop" },
  ],
  ESTETICA: [
    { src: "/landing/estetica/fotos/hero-1.webp", alt: "Cabeleireira penteando uma cliente no salão", legenda: "Salão" },
    { src: "/landing/estetica/fotos/hero-2.webp", alt: "Esteticista aplicando máscara facial numa cliente", legenda: "Estética facial" },
    { src: "/landing/estetica/fotos/hero-3.webp", alt: "Manicure pintando as unhas de uma cliente", legenda: "Unhas" },
    { src: "/home/fotos/estetica.webp", alt: "Profissional de beleza atendendo uma cliente", legenda: "Beleza" },
  ],
  GESTAO: [
    { src: "/publico/fotos/artigos/leitora.webp", alt: "Mulher lendo no tablet", legenda: "Planejamento" },
    { src: "/publico/fotos/ferramentas/loja.webp", alt: "Duas sócias trabalhando no notebook", legenda: "Sócias" },
    { src: "/publico/fotos/artigos/cafe.webp", alt: "Mulher com café e tablet", legenda: "Rotina" },
    { src: "/publico/fotos/sobre/casal.webp", alt: "Casal dono de mercearia sorrindo", legenda: "Negócio de família" },
  ],
};

function textos(categoria: CategoriaArtigoValue | null) {
  return categoria
    ? CATEGORIA_SEO[categoria]
    : { titulo: TITULO_GERAL, h1: H1_GERAL, descricao: DESCRICAO_GERAL };
}

export function metadataListagemArtigos(
  categoria: CategoriaArtigoValue | null,
  pagina: number,
): Metadata {
  const t = textos(categoria);
  return metadataPublica({
    titulo: pagina > 1 ? t.titulo.replace(" | Poeira Tecnologia", ` (página ${pagina}) | Poeira Tecnologia`) : t.titulo,
    descricao: t.descricao,
    caminho: hrefListagemArtigos(categoria, pagina),
    arte: { eyebrow: "Artigos Poeira Tecnologia", titulo: t.h1 },
  });
}

export function lerPagina(valor: string | undefined): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 2 && n <= 500 ? n : null;
}

/** Listagem de artigos (geral ou por categoria), estática com ISR. */
export async function ListagemArtigos({
  categoria,
  pagina,
}: {
  categoria: CategoriaArtigoValue | null;
  pagina: number;
}) {
  await publicarArtigosAgendadosVencidos();
  const where = { status: "PUBLICADO" as const, ...(categoria ? { categoria } : {}) };
  const [total, artigos] = await Promise.all([
    prisma.artigo.count({ where }),
    prisma.artigo.findMany({
      where,
      orderBy: { publicadoEm: "desc" },
      skip: (pagina - 1) * ARTIGOS_POR_PAGINA,
      take: ARTIGOS_POR_PAGINA,
      select: {
        slug: true,
        titulo: true,
        resumo: true,
        categoria: true,
        imagemCapa: true,
        imagemCapaAlt: true,
        tempoLeitura: true,
      },
    }),
  ]);
  const totalPaginas = Math.max(1, Math.ceil(total / ARTIGOS_POR_PAGINA));
  if (pagina > totalPaginas) notFound();

  const t = textos(categoria);
  const caminho = hrefListagemArtigos(categoria, pagina);
  const migalhas: Migalha[] = [
    { nome: "Artigos", caminho: "/artigos" },
    ...(categoria
      ? [{ nome: CATEGORIA_ARTIGO_LABEL_CURTO[categoria], caminho: hrefListagemArtigos(categoria) }]
      : []),
    ...(pagina > 1 ? [{ nome: `Página ${pagina}`, caminho }] : []),
  ];
  const [primeiro, ...resto] = artigos;
  const comDestaque = pagina === 1 && primeiro;
  const solucao = categoria ? CATEGORIA_SOLUCAO[categoria] : CATEGORIA_SOLUCAO.GESTAO;

  const schemas = [
    schemaMigalhas(migalhas),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: t.titulo,
      description: t.descricao,
      url: urlAbsoluta(caminho),
      inLanguage: "pt-BR",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: artigos.map((a, i) => ({
          "@type": "ListItem",
          position: (pagina - 1) * ARTIGOS_POR_PAGINA + i + 1,
          url: urlAbsoluta(`/artigos/${a.slug}`),
          name: a.titulo,
        })),
      },
    },
  ];

  const chips: { valor: CategoriaArtigoValue | null; label: string }[] = [
    { valor: null, label: "Todos" },
    ...CATEGORIAS_ARTIGO.map((valor) => ({ valor, label: CATEGORIA_ARTIGO_LABEL_CURTO[valor] })),
  ];

  return (
    <PaginaPublica schemas={schemas} tema="violeta">
      <HeroPublico
        migalhas={migalhas}
        eyebrow={categoria ? `Artigos · ${CATEGORIA_ARTIGO_LABEL_CURTO[categoria]}` : "Artigos"}
        titulo={t.h1}
        sub={t.descricao}
        fotos={pagina === 1 ? FOTOS[categoria ?? "TODOS"] : undefined}
      >
        <nav aria-label="Categorias">
          <ul className="pp-chips pp-chips--escuro">
            {chips.map((chip) => (
              <li key={chip.label}>
                <Link
                  href={hrefListagemArtigos(chip.valor)}
                  className="pp-chip"
                  aria-current={chip.valor === categoria ? "page" : undefined}
                >
                  {chip.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </HeroPublico>

      <Secao
        id="artigos"
        eyebrow={pagina > 1 ? `Página ${pagina}` : "Mais recentes"}
        titulo={categoria ? `Artigos sobre ${CATEGORIA_ARTIGO_LABEL_CURTO[categoria].toLowerCase()}` : "Leituras de poucos minutos, ideias pra usar hoje"}
      >
        {artigos.length === 0 ? (
          <p className="pp-vazio">Os primeiros artigos desta categoria estão sendo escritos. Volte em breve.</p>
        ) : (
          <div style={{ display: "grid", gap: 18 }}>
            {comDestaque ? (
              <ul className="pp-grade">
                <CardArtigo artigo={primeiro} destaque prioridade />
              </ul>
            ) : null}
            <ul className="pp-grade pp-grade--3">
              {(comDestaque ? resto : artigos).map((a, i) => (
                <CardArtigo key={a.slug} artigo={a} prioridade={!comDestaque && i < 3} />
              ))}
            </ul>
          </div>
        )}

        {totalPaginas > 1 ? (
          <nav aria-label="Páginas" style={{ marginTop: 40 }}>
            <ul className="pp-chips" style={{ justifyContent: "center", flexWrap: "wrap" }}>
              {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((n) => (
                <li key={n}>
                  <Link
                    href={hrefListagemArtigos(categoria, n)}
                    className="pp-chip"
                    aria-current={n === pagina ? "page" : undefined}
                    aria-label={`Página ${n}`}
                  >
                    {n}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </Secao>

      <CtaFaixa titulo={solucao.titulo} texto={solucao.texto}>
        <Link href={solucao.href} className="pp-btn pp-btn--grande">
          {solucao.botao}
        </Link>
      </CtaFaixa>
    </PaginaPublica>
  );
}
