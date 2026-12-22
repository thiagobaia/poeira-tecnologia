/** Constantes e helpers de artigos seguros para client e server. */

export const CATEGORIAS_ARTIGO = [
  "BARBEARIA",
  "PETSHOP",
  "ESTETICA",
  "GESTAO",
] as const;

export type CategoriaArtigoValue = (typeof CATEGORIAS_ARTIGO)[number];

export const STATUS_ARTIGO = ["RASCUNHO", "PUBLICADO", "AGENDADO"] as const;

export type StatusArtigoValue = (typeof STATUS_ARTIGO)[number];

export const CATEGORIA_ARTIGO_LABEL: Record<CategoriaArtigoValue, string> = {
  BARBEARIA: "Barbearia",
  PETSHOP: "Pet Shop",
  ESTETICA: "Estética",
  GESTAO: "Gestão de Negócio",
};

/** Rótulo curto usado nos chips de filtro públicos. */
export const CATEGORIA_ARTIGO_LABEL_CURTO: Record<CategoriaArtigoValue, string> = {
  BARBEARIA: "Barbearia",
  PETSHOP: "Pet Shop",
  ESTETICA: "Estética",
  GESTAO: "Gestão",
};

export const CATEGORIA_ARTIGO_BADGE: Record<CategoriaArtigoValue, string> = {
  BARBEARIA:
    "bg-amber-500/10 text-amber-800 ring-1 ring-amber-500/30 dark:text-amber-200",
  PETSHOP:
    "bg-emerald-500/10 text-emerald-800 ring-1 ring-emerald-500/30 dark:text-emerald-200",
  ESTETICA:
    "bg-pink-500/10 text-pink-800 ring-1 ring-pink-500/30 dark:text-pink-200",
  GESTAO:
    "bg-blue-500/10 text-blue-800 ring-1 ring-blue-500/30 dark:text-blue-200",
};

export const STATUS_ARTIGO_LABEL: Record<StatusArtigoValue, string> = {
  RASCUNHO: "Rascunho",
  PUBLICADO: "Publicado",
  AGENDADO: "Agendado",
};

export const ARTIGO_RESUMO_MIN = 50;
export const ARTIGO_RESUMO_MAX = 160;
export const ARTIGO_CONTEUDO_MIN = 300;
export const ARTIGOS_POR_PAGINA = 12;

export const SLUG_ARTIGO_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Bloqueia anos/datas no título ("... em 2026") — envelhecem o artigo no Google. */
export const TITULO_COM_DATA_REGEX = /\d{4}/;

export function isCategoriaArtigo(value: unknown): value is CategoriaArtigoValue {
  return (
    typeof value === "string" &&
    (CATEGORIAS_ARTIGO as readonly string[]).includes(value)
  );
}

export function isStatusArtigo(value: unknown): value is StatusArtigoValue {
  return (
    typeof value === "string" &&
    (STATUS_ARTIGO as readonly string[]).includes(value)
  );
}

export function slugificarArtigo(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90)
    .replace(/-+$/g, "");
}

const ENTIDADES_HTML: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

export function textoDeHtml(html: string): string {
  return (html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, (entidade) => ENTIDADES_HTML[entidade] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function calcularTempoLeitura(html: string): number {
  const texto = textoDeHtml(html);
  if (!texto) return 1;
  return Math.max(1, Math.ceil(texto.split(/\s+/).length / 200));
}

export function truncarTexto(texto: string, max: number): string {
  if (texto.length <= max) return texto;
  return `${texto.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

export function hrefArtigo(slug: string): string {
  return `/artigos/${slug}`;
}
