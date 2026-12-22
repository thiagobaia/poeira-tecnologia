/** Sumário (TOC) gerado dos headers de um markdown. */
export type TocItem = {
  id: string;
  texto: string;
  nivel: 2 | 3;
};

export function slugDeTitulo(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function limparMarkdownInline(texto: string): string {
  return texto
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]/g, "")
    .replace(/#+\s*$/, "")
    .trim();
}

export function extrairToc(markdown: string): TocItem[] {
  const linhas = (markdown ?? "").replace(/\r\n/g, "\n").split("\n");
  const itens: TocItem[] = [];
  let dentroDeCodigo = false;

  for (const linha of linhas) {
    if (/^\s*(```|~~~)/.test(linha)) {
      dentroDeCodigo = !dentroDeCodigo;
      continue;
    }
    if (dentroDeCodigo) continue;

    const match = linha.match(/^(#{2,3})\s+(.+)$/);
    if (!match) continue;

    const texto = limparMarkdownInline(match[2]);
    const id = slugDeTitulo(texto);
    if (!texto || !id) continue;

    itens.push({ id, texto, nivel: match[1].length === 2 ? 2 : 3 });
  }

  return itens;
}
