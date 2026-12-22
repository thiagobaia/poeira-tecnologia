import "server-only";

import { slugDeTitulo, type TocItem } from "@/lib/markdown-toc";
import { prisma } from "@/lib/prisma";
import { isUploadPathForSubdir } from "@/lib/uploads";
import sanitizeHtml from "sanitize-html";

export const ARTIGOS_BASE_URL = "https://poeira.tech";

const HOSTS_INTERNOS = new Set(["poeira.tech", "www.poeira.tech"]);

function linkExterno(href: string): boolean {
  try {
    const url = new URL(href);
    return /^https?:$/.test(url.protocol) && !HOSTS_INTERNOS.has(url.hostname);
  } catch {
    return false;
  }
}

/**
 * Allowlist do HTML gerado pelo TipTap. Tudo fora disso (script, iframe,
 * style, on*, classes) é descartado.
 */
const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "h2",
    "h3",
    "h4",
    "strong",
    "em",
    "a",
    "ul",
    "ol",
    "li",
    "blockquote",
    "code",
    "pre",
    "img",
    "hr",
    "br",
  ],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["http", "https"] },
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    // TipTap usa <h1> se alguém colar conteúdo; o H1 da página é o título.
    h1: "h2",
    h5: "h4",
    h6: "h4",
    b: "strong",
    i: "em",
    a: (tagName, attribs): sanitizeHtml.Tag => {
      const href = attribs.href ?? "";
      if (linkExterno(href)) {
        return {
          tagName,
          attribs: { href, target: "_blank", rel: "noopener noreferrer" },
        };
      }
      return { tagName, attribs: { href } };
    },
  },
  // Só imagens enviadas pelo pipeline de uploads (a CSP bloqueia hosts externos).
  exclusiveFilter: (frame) =>
    frame.tag === "img" && !isUploadPathForSubdir(frame.attribs.src, "artigos"),
};

export function sanitizarConteudoArtigo(html: string): string {
  return sanitizeHtml(html ?? "", SANITIZE_OPTIONS)
    .replace(/<p>\s*<\/p>/g, "")
    .trim();
}

/**
 * Injeta `id` nos H2/H3 do HTML (já sanitizado) e devolve o sumário.
 * IDs duplicados recebem sufixo numérico.
 */
export function montarConteudoComToc(html: string): {
  html: string;
  toc: TocItem[];
} {
  const toc: TocItem[] = [];
  const usados = new Map<string, number>();

  const comIds = html.replace(
    /<h([23])>([\s\S]*?)<\/h\1>/g,
    (_match, nivel: string, interno: string) => {
      const texto = sanitizeHtml(interno, { allowedTags: [], allowedAttributes: {} })
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
      const base = slugDeTitulo(texto) || "secao";
      const repeticoes = usados.get(base) ?? 0;
      usados.set(base, repeticoes + 1);
      const id = repeticoes === 0 ? base : `${base}-${repeticoes + 1}`;

      if (texto) {
        toc.push({ id, texto, nivel: nivel === "2" ? 2 : 3 });
      }

      return `<h${nivel} id="${id}">${interno}</h${nivel}>`;
    },
  );

  return { html: comIds, toc };
}

export function urlAbsolutaArtigo(caminho: string | null | undefined): string | undefined {
  if (!caminho) return undefined;
  if (/^https?:\/\//i.test(caminho)) return caminho;
  return `${ARTIGOS_BASE_URL}${caminho.startsWith("/") ? "" : "/"}${caminho}`;
}

const INTERVALO_CHECK_AGENDADOS_MS = 30_000;
let ultimoCheckAgendados = 0;

/**
 * Promove artigos AGENDADO cujo horário já passou. Roda de forma preguiçosa
 * nas rotas públicas (listagem, artigo, sitemap, llms.txt) — não há cron
 * dedicado. Throttled em memória para não bater no banco a cada request.
 */
export async function publicarArtigosAgendadosVencidos(): Promise<void> {
  const agora = Date.now();
  if (agora - ultimoCheckAgendados < INTERVALO_CHECK_AGENDADOS_MS) return;
  ultimoCheckAgendados = agora;

  try {
    // Via client (não $executeRaw): as colunas são TIMESTAMP sem fuso em UTC e
    // NOW() do Postgres compararia no fuso da sessão.
    const vencidos = await prisma.artigo.findMany({
      where: { status: "AGENDADO", agendadoPara: { lte: new Date(agora) } },
      select: { id: true, publicadoEm: true, agendadoPara: true },
    });
    if (vencidos.length === 0) return;

    await prisma.$transaction(
      vencidos.map((artigo) =>
        prisma.artigo.update({
          where: { id: artigo.id, status: "AGENDADO" },
          data: {
            status: "PUBLICADO",
            publicadoEm: artigo.publicadoEm ?? artigo.agendadoPara,
            slugTravado: true,
            agendadoPara: null,
          },
        }),
      ),
    );
  } catch (error) {
    console.error("[artigos] falha ao publicar agendados", error);
  }
}
