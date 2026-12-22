import "server-only";

import { cookies } from "next/headers";

/**
 * Fala com a loja onde este sistema foi comprado. Só acontece quando o dono abre a tela Atualizações,
 * e a única coisa enviada é o acesso da compra: nada do seu negócio nem dos seus clientes.
 */
export type ItemNovo = { titulo: string; texto: string; foto?: string };
export type VersaoLoja = { id: string; data: string; titulo: string; resumo: string; itens: ItemNovo[] };
export type BonusLoja = { id: string; nome: string; ramo: string; descricao: string; pronto: boolean; cor: string; figura: string };
export type Loja = { liberado: boolean; preco: number; versoes: VersaoLoja[]; bonus: BonusLoja[] };
export type Situacao = { tipo: "ok"; loja: Loja } | { tipo: "sem-acesso" } | { tipo: "recusado" } | { tipo: "fora" };
type Conexao = { url: string; acesso: string };

const COOKIE = "atualizacoes_acesso";
const ACESSO = /^[\w-]+\.[\w-]+$/;

function valida(url: string, acesso: string): Conexao | null {
  try {
    const u = new URL(url);
    const local = process.env.NODE_ENV !== "production" && u.hostname === "localhost";
    if (u.protocol !== "https:" && !local) return null;
    return ACESSO.test(acesso) ? { url: u.origin, acesso } : null;
  } catch {
    return null;
  }
}

/** O link que chegou por e-mail: https://loja/minha-compra#acesso=... */
export function lerLink(link: string): Conexao | null {
  try {
    const u = new URL(link.trim());
    return valida(u.origin, new URLSearchParams(u.hash.slice(1)).get("acesso") ?? "");
  } catch {
    return null;
  }
}

/** Do .env, que já veio com a compra; ou do link que o dono colou neste navegador. */
export async function conexao(): Promise<Conexao | null> {
  const doEnv = valida(process.env.ATUALIZACOES_URL ?? "", process.env.ATUALIZACOES_ACESSO ?? "");
  if (doEnv) return doEnv;
  const salvo = (await cookies()).get(COOKIE)?.value ?? "";
  const i = salvo.lastIndexOf("|");
  return i > 0 ? valida(salvo.slice(0, i), salvo.slice(i + 1)) : null;
}

export async function lembrar(c: Conexao) {
  (await cookies()).set(COOKIE, `${c.url}|${c.acesso}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
}

export function chamar(c: Conexao, caminho: string, init: RequestInit & { segundos?: number } = {}) {
  const { segundos = 10, ...resto } = init;
  // redirect "error": o acesso nunca segue para outro endereço.
  return fetch(`${c.url}${caminho}`, {
    ...resto, headers: { ...resto.headers, "x-acesso": c.acesso }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(segundos * 1000),
  });
}

export async function consultarLoja(c?: Conexao | null): Promise<Situacao> {
  const con = c ?? (await conexao());
  if (!con) return { tipo: "sem-acesso" };
  try {
    const r = await chamar(con, "/api/loja/sistema");
    if (r.status === 404) return { tipo: "recusado" };
    if (!r.ok) return { tipo: "fora" };
    return { tipo: "ok", loja: (await r.json()) as Loja };
  } catch {
    return { tipo: "fora" };
  }
}
