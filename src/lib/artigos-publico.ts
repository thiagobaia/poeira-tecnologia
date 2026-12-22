import { CATEGORIAS_ARTIGO, type CategoriaArtigoValue } from "@/lib/artigos";

/** URLs públicas e textos de SEO das categorias de artigos. */

export const CATEGORIA_SLUG: Record<CategoriaArtigoValue, string> = {
  BARBEARIA: "barbearia",
  PETSHOP: "pet-shop",
  ESTETICA: "estetica",
  GESTAO: "gestao",
};

export function categoriaDoSlug(slug: string): CategoriaArtigoValue | null {
  return CATEGORIAS_ARTIGO.find((c) => CATEGORIA_SLUG[c] === slug) ?? null;
}

export function hrefListagemArtigos(
  categoria: CategoriaArtigoValue | null,
  pagina = 1,
): string {
  const base = categoria ? `/artigos/categoria/${CATEGORIA_SLUG[categoria]}` : "/artigos";
  return pagina > 1 ? `${base}/pagina/${pagina}` : base;
}

export const CATEGORIA_SEO: Record<
  CategoriaArtigoValue,
  { titulo: string; h1: string; descricao: string }
> = {
  BARBEARIA: {
    titulo: "Artigos sobre gestão de barbearia | Poeira Tecnologia",
    h1: "Gestão de barbearia na prática",
    descricao:
      "Como lotar a agenda, calcular comissão de barbeiro, criar assinatura de corte e lucrar mais com a sua barbearia. Artigos práticos da Poeira Tecnologia.",
  },
  PETSHOP: {
    titulo: "Artigos sobre gestão de pet shop | Poeira Tecnologia",
    h1: "Gestão de pet shop na prática",
    descricao:
      "Banho e tosa, hotel, creche e dog walker: como organizar a agenda, vender pacotes e fidelizar tutores. Artigos práticos da Poeira Tecnologia.",
  },
  ESTETICA: {
    titulo: "Artigos sobre gestão de estética e beleza | Poeira Tecnologia",
    h1: "Gestão de estética e beleza na prática",
    descricao:
      "Salão, clínica de estética, unhas e cílios: anamnese, pacotes de sessões, agenda e fidelização. Artigos práticos da Poeira Tecnologia.",
  },
  GESTAO: {
    titulo: "Artigos sobre gestão de pequenos negócios | Poeira Tecnologia",
    h1: "Gestão de pequeno negócio na prática",
    descricao:
      "Financeiro, precificação, equipe e marketing local para quem tem negócio de serviço. Artigos práticos e diretos da Poeira Tecnologia.",
  },
};

/** Página de solução ligada a cada categoria (CTA no fim do artigo). */
export const CATEGORIA_SOLUCAO: Record<
  CategoriaArtigoValue,
  { href: string; titulo: string; texto: string; botao: string }
> = {
  BARBEARIA: {
    href: "/sistema-para-barbearia",
    titulo: "Sua barbearia com agenda online e comissão automática.",
    texto: "Site com o nome da barbearia, cliente marcando sozinho e o relatório do mês pronto.",
    botao: "Ver o sistema para barbearia",
  },
  PETSHOP: {
    titulo: "Seu pet shop com o tutor marcando sozinho.",
    href: "/sistema-para-pet-shop",
    texto: "Banho e tosa, passeio, hotel e creche numa agenda só, com a ficha de cada pet.",
    botao: "Ver o sistema para pet shop",
  },
  ESTETICA: {
    titulo: "Seu espaço de beleza sem papel e sem WhatsApp lotado.",
    href: "/sistema-para-estetica",
    texto: "Agenda online, anamnese e termo digitais e pacotes de sessões.",
    botao: "Ver o sistema para estética",
  },
  GESTAO: {
    titulo: "Seu negócio funcionando sozinho.",
    href: "/cadastro",
    texto: "Site, agenda online, comissão e financeiro num sistema só. Pronto em minutos.",
    botao: "Criar meu sistema grátis",
  },
};
