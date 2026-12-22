import type { Metadata } from "next";

/**
 * SEO das páginas públicas da Poeira Tecnologia (marketing, vitrines, artigos, legais).
 * Nunca usar nos sites dos tenants: lá o domínio e a marca são do cliente.
 */

export const SITE_URL = "https://poeira.tech";
export const SITE_NOME = "Poeira Tecnologia";

/** Caminho relativo ou URL completa → URL absoluta em poeira.tech. */
export function urlAbsoluta(caminho: string): string {
  if (/^https?:\/\//i.test(caminho)) return caminho;
  if (caminho === "/" || caminho === "") return SITE_URL;
  return `${SITE_URL}${caminho.startsWith("/") ? "" : "/"}${caminho}`;
}

/** Corta no limite sem quebrar palavra (meta description: até ~160). */
export function resumir(texto: string, limite = 158): string {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (limpo.length <= limite) return limpo;
  const corte = limpo.slice(0, limite - 1);
  const ultimoEspaco = corte.lastIndexOf(" ");
  return `${corte.slice(0, ultimoEspaco > limite * 0.6 ? ultimoEspaco : corte.length).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** Remove markdown/HTML simples para virar texto de meta tag. */
export function textoPuro(conteudo: string): string {
  return conteudo
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type ArteOg = {
  /** Linha pequena acima do título (ex.: "Ferramenta"). */
  eyebrow: string;
  titulo: string;
};

/** Arte 1200x630 com a marca, gerada em /api/og. */
export function urlArteOg({ eyebrow, titulo }: ArteOg): string {
  const params = new URLSearchParams({ e: eyebrow, t: titulo });
  return `/api/og?${params.toString()}`;
}

/** Capa de ferramenta/serviço convertida em 1200x630 JPG (WhatsApp lê). */
export function urlOgItem(
  tipo: "ferramenta" | "servico",
  slug: string,
  versao: Date,
): string {
  const params = new URLSearchParams({ v: String(versao.getTime()) });
  return `/api/og/${tipo}/${encodeURIComponent(slug)}?${params.toString()}`;
}

type OpcoesMetadata = {
  /** Título completo da aba (até ~60 caracteres; já com "| Poeira Tecnologia" se quiser). */
  titulo: string;
  descricao: string;
  /** Caminho canônico, ex.: "/ferramentas/minha-ferramenta". */
  caminho: string;
  /** Imagem de compartilhamento; sem ela, usa a arte com eyebrow + título. */
  imagem?: { url: string; alt: string; width?: number; height?: number } | null;
  arte?: ArteOg;
  tipo?: "website" | "article";
  publicadoEm?: Date | null;
  modificadoEm?: Date | null;
  secao?: string;
  tags?: string[];
  palavrasChave?: string[];
  semIndice?: boolean;
};

export function metadataPublica(o: OpcoesMetadata): Metadata {
  const url = urlAbsoluta(o.caminho);
  const descricao = resumir(o.descricao);
  const imagem =
    o.imagem ??
    (o.arte
      ? { url: urlArteOg(o.arte), alt: o.arte.titulo, width: 1200, height: 630 }
      : null);
  const imagens = imagem
    ? [
        {
          url: urlAbsoluta(imagem.url),
          alt: imagem.alt,
          width: imagem.width ?? 1200,
          height: imagem.height ?? 630,
        },
      ]
    : undefined;

  return {
    metadataBase: new URL(SITE_URL),
    title: { absolute: o.titulo },
    description: descricao,
    keywords: o.palavrasChave,
    alternates: { canonical: url },
    robots: o.semIndice
      ? { index: false, follow: true }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
    openGraph:
      o.tipo === "article"
        ? {
            type: "article",
            title: o.titulo,
            description: descricao,
            url,
            siteName: SITE_NOME,
            locale: "pt_BR",
            images: imagens,
            publishedTime: o.publicadoEm?.toISOString(),
            modifiedTime: o.modificadoEm?.toISOString(),
            section: o.secao,
            tags: o.tags,
          }
        : {
            type: "website",
            title: o.titulo,
            description: descricao,
            url,
            siteName: SITE_NOME,
            locale: "pt_BR",
            images: imagens,
          },
    twitter: {
      card: "summary_large_image",
      title: o.titulo,
      description: descricao,
      images: imagens?.map((i) => i.url),
    },
  };
}

export type Migalha = { nome: string; caminho: string };

/** BreadcrumbList: sempre começa no Início. */
export function schemaMigalhas(itens: Migalha[]) {
  const todos = [{ nome: "Início", caminho: "/" }, ...itens];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: todos.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.nome,
      item: urlAbsoluta(item.caminho),
    })),
  };
}

export type ItemFaq = { pergunta: string; resposta: string };

export function schemaFaq(itens: ItemFaq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: itens.map((f) => ({
      "@type": "Question",
      name: f.pergunta,
      acceptedAnswer: { "@type": "Answer", text: f.resposta },
    })),
  };
}

export const ORGANIZACAO_REF = {
  "@type": "Organization",
  name: SITE_NOME,
  url: SITE_URL,
  logo: urlAbsoluta("/k-icon.png"),
} as const;
