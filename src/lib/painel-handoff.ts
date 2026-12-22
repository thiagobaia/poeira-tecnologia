import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Passe de sessão entre hosts: o login vive por host (poeira.tech e
 * {slug}.poeira.tech não dividem cookie). Quem já está logado em um ganha
 * um passe curto, de uso único, pra entrar no painel do próprio subdomínio
 * sem digitar a senha de novo.
 */

const VALIDADE_MS = 2 * 60 * 1000;

/** "Tenant" do passe que entra no site institucional (poeira.tech). */
export const PASSE_RAIZ = "@plataforma";
const usados = new Map<string, number>();

type Payload = { u: string; s: string; e: number; n: string };

function segredo(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET ausente.");
  return s;
}

function assinar(dados: string): string {
  return createHmac("sha256", segredo()).update(`handoff:${dados}`).digest("base64url");
}

export function criarPassePainel(userId: string, tenantSlug: string): string {
  const payload: Payload = {
    u: userId,
    s: tenantSlug,
    e: Date.now() + VALIDADE_MS,
    n: randomBytes(12).toString("base64url"),
  };
  const dados = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${dados}.${assinar(dados)}`;
}

/** userId do passe, se válido para este tenant e ainda não usado. */
export function consumirPassePainel(passe: string, tenantSlug: string): string | null {
  const [dados, assinatura] = passe.split(".");
  if (!dados || !assinatura) return null;

  const esperado = Buffer.from(assinar(dados));
  const recebido = Buffer.from(assinatura);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) {
    return null;
  }

  let payload: Payload;
  try {
    payload = JSON.parse(Buffer.from(dados, "base64url").toString("utf8")) as Payload;
  } catch {
    return null;
  }

  const agora = Date.now();
  if (payload.s !== tenantSlug || payload.e < agora || usados.has(payload.n)) {
    return null;
  }
  usados.set(payload.n, payload.e);
  for (const [nonce, expira] of usados) {
    if (expira < agora) usados.delete(nonce);
  }
  return payload.u;
}
