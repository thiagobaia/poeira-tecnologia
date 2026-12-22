/**
 * Slug do subdomínio ({slug}.poeira.tech): regras compartilhadas entre o
 * cliente (preview e validação na hora) e o servidor.
 */

const FORMATO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Subdomínios da própria plataforma. */
const RESERVADOS = new Set([
  "www",
  "app",
  "api",
  "admin",
  "painel",
  "staff",
  "mail",
  "email",
  "blog",
  "suporte",
  "ajuda",
  "status",
  "plataforma",
  "login",
  "cadastro",
]);

export const SLUG_MIN = 3;
export const SLUG_MAX = 30;

/** "Barbearia do João" → "barbearia-do-joao". */
export function sugerirSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
}

/** Deixa o que a pessoa digita no formato do slug, sem travar a digitação. */
export function limparSlugDigitado(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/g, "")
    .slice(0, SLUG_MAX);
}

/** Mensagem de erro de formato, ou null se o slug é válido. */
export function erroFormatoSlug(slug: string): string | null {
  if (slug.length < SLUG_MIN) return `Use pelo menos ${SLUG_MIN} caracteres.`;
  if (slug.length > SLUG_MAX) return `Use no máximo ${SLUG_MAX} caracteres.`;
  if (!FORMATO.test(slug)) {
    return "Só letras minúsculas, números e hífen (sem hífen no começo ou no fim).";
  }
  if (RESERVADOS.has(slug)) return "Esse endereço já está em uso. Tente outro.";
  return null;
}

export const SLUG_EM_USO = "Esse endereço já está em uso. Tente outro.";

/**
 * O cadastro sem campo de endereço (home, landings) gera o slug do nome e, se
 * já tem dono, põe -2…-9 ou um final sorteado. Só esse caso precisa perguntar
 * o endereço na primeira entrada; slug escolhido pelo dono nunca é perguntado.
 */
export function slugComSufixoAutomatico(slug: string, nome: string): boolean {
  const base = sugerirSlug(nome).slice(0, SLUG_MAX - 5).replace(/-+$/g, "");
  if (!base || !slug.startsWith(`${base}-`)) return false;
  return /^([2-9]|[a-z0-9]{4})$/.test(slug.slice(base.length + 1));
}
