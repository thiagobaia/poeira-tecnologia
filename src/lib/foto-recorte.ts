/**
 * Recorte = foto sem fundo (PNG/WebP transparente). Vem de dois lugares: a arte que
 * acompanha o modelo Quintal (/temas/quintal) e as fotos sem fundo que o dono envia
 * no Meu Site, gravadas como recorte-*.webp.
 */
export const ARTE_QUINTAL = ["shiba", "gato-aceno", "corgi", "gata-patas", "spitz", "labrador", "filhote", "bichon"].map(
  (nome) => `/temas/quintal/${nome}.webp`,
);

/** Fila do topo (6), serviços, sobre, planos e rodapé do modelo Patinhas. */
export const ARTE_PATINHAS = ["galgo", "filhote", "gata-branca", "gatinho", "gato-laranja", "dalmata", "linguarudo", "abraco", "dupla", "shihtzu"].map(
  (nome) => `/temas/patinhas/${nome}.webp`,
);
/** Topo, sobre e pacotes do modelo Rosa Quartzo. */
export const ARTE_ROSA = ["sorriso", "toalha", "rosto"].map((nome) => `/temas/rosa/${nome}.webp`);

/** A arte do modelo; as fotos sem fundo do dono tomam os lugares na ordem de `lugares`. */
export const comRecortesDoDono = (arte: readonly string[], fotos: readonly string[], lugares: readonly number[]) => {
  const doDono = fotos.filter((f) => ehRecorte(f) && !ehArteDoModelo(f));
  return arte.map((url, i) => doDono[lugares.indexOf(i)] ?? url);
};

const gente = (...nomes: string[]) => nomes.map((n) => `/temas/gente/${n}.webp`);
const bichos = (...nomes: string[]) => nomes.map((n) => (n.includes("/") ? `/temas/${n}.webp` : `/temas/patinhas/${n}.webp`));

/** Fotos que já vêm em cada modelo, por lugar: topo, Sobre e planos (no Nude, as três do topo e o Sobre). */
const ARTE_POR_TEMA: Record<string, { pessoas: string[]; pet?: string[] }> = {
  "rosa-quartzo": { pessoas: ARTE_ROSA },
  "nude-natural": { pessoas: [...gente("ruiva", "serena"), "/temas/rosa/sorriso.webp", ...gente("luz")] },
  black: { pessoas: gente("noite", "brinco", "perfil-ouro") },
  lavanda: { pessoas: [...gente("coque", "luz"), "/temas/rosa/sorriso.webp"] },
  street: { pessoas: gente("risco", "jaqueta", "oculos"), pet: bichos("quintal/shiba", "linguarudo", "dalmata") },
  vintage: { pessoas: gente("suspensorio", "camisa", "xadrez"), pet: bichos("linguarudo", "abraco", "dalmata") },
  speakeasy: { pessoas: gente("terno", "oculos", "camisa"), pet: bichos("gata-branca", "abraco", "dalmata") },
  heritage: { pessoas: gente("xadrez", "camisa", "azul"), pet: bichos("dalmata", "abraco", "gato-laranja") },
  studio: { pessoas: gente("barbeiro", "raspado", "azul"), pet: bichos("abraco", "filhote", "linguarudo") },
  craft: { pessoas: gente("bone", "azul", "raspado"), pet: bichos("filhote", "abraco", "shihtzu") },
  portrait: { pessoas: gente("loiro", "camisa", "oculos"), pet: bichos("gato-laranja", "abraco", "gata-branca") },
  prestige: { pessoas: gente("camisa", "terno", "xadrez"), pet: bichos("gata-branca", "abraco", "galgo") },
};
export const temArteDoModelo = (slug: string) => slug in ARTE_POR_TEMA;

export type Peca = { url: string; tipo: "arte" | "dono" | "foto" };
/** Cada foto da capa ocupa um lugar, na ordem do Meu Site; lugar sem foto fica com a do modelo. */
export function pecasDoTema(slug: string, pet: boolean, fotos: readonly string[]): Peca[] {
  const { pessoas, pet: animais } = ARTE_POR_TEMA[slug];
  const doDono = fotos.filter((f) => !ehArteDoModelo(f));
  return (pet && animais ? animais : pessoas).map((url, i) =>
    doDono[i] ? { url: doDono[i], tipo: ehRecorte(doDono[i]) ? "dono" : "foto" } : { url, tipo: "arte" },
  );
}

export const ehArteDoModelo = (url: string) => url.startsWith("/temas/");
export const ehRecorte = (url: string) => ehArteDoModelo(url) || /\/recorte-[^/]+\.webp$/.test(url);

/** Para quem mostra a capa como foto cheia (login, compartilhamento, outros modelos). */
export const semRecortes = (urls: readonly string[]) => urls.filter((u) => u.trim() && !ehRecorte(u));
