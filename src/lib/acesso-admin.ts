import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

/**
 * "Acessar como cliente": o SUPER_ADMIN abre o painel de uma conta sem trocar
 * a própria sessão. O cookie assinado só diz qual conta usar; quem decide se
 * vale é o callback de sessão (role SUPER_ADMIN + adminId igual ao logado).
 */

export const ACESSO_ADMIN_COOKIE = "plataforma_impersonar";
export const ACESSO_ADMIN_DURACAO_MS = 60 * 60 * 1000;

export const MSG_BLOQUEADO_ACESSO_ADMIN =
  "Ação bloqueada: você está acessando esta conta como administrador.";

export type AcessoAdminPayload = {
  accountId: string;
  adminId: string;
  exp: number;
};

function segredo(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET ausente.");
  return s;
}

function assinar(dados: string): string {
  return createHmac("sha256", segredo()).update(`impersonar:${dados}`).digest("base64url");
}

export function criarCookieAcessoAdmin(accountId: string, adminId: string): string {
  const payload: AcessoAdminPayload = {
    accountId,
    adminId,
    exp: Date.now() + ACESSO_ADMIN_DURACAO_MS,
  };
  const dados = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${dados}.${assinar(dados)}`;
}

/** Payload do cookie se a assinatura confere e não venceu; senão null. */
export function lerCookieAcessoAdmin(valor: string | null | undefined): AcessoAdminPayload | null {
  if (!valor) return null;
  const [dados, assinatura] = valor.split(".");
  if (!dados || !assinatura) return null;

  let esperado: Buffer;
  try {
    esperado = Buffer.from(assinar(dados));
  } catch {
    return null;
  }
  const recebido = Buffer.from(assinatura);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) {
    return null;
  }

  try {
    const p = JSON.parse(Buffer.from(dados, "base64url").toString("utf8")) as AcessoAdminPayload;
    if (
      typeof p.accountId !== "string" ||
      typeof p.adminId !== "string" ||
      typeof p.exp !== "number" ||
      p.exp < Date.now()
    ) {
      return null;
    }
    return p;
  } catch {
    return null;
  }
}

export function opcoesCookieAcessoAdmin(exp: number) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/",
    expires: new Date(exp),
  };
}

export function apagarCookieAcessoAdmin(response: NextResponse): NextResponse {
  response.cookies.set(ACESSO_ADMIN_COOKIE, "", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

/** Origem pública do request (atrás do proxy, request.url aponta pro Node). */
export function origemDoRequest(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

type SessaoComAcesso = { user?: { acessoAdmin?: { accountId: string } | null } } | null;

/** Resposta 403 se a sessão está em "acessar como cliente"; senão null. */
export function respostaBloqueioAcessoAdmin(session: SessaoComAcesso): NextResponse | null {
  if (!session?.user?.acessoAdmin) return null;
  return NextResponse.json({ error: MSG_BLOQUEADO_ACESSO_ADMIN }, { status: 403 });
}

/** Para server actions: mensagem de bloqueio ou null. */
export function mensagemBloqueioAcessoAdmin(session: SessaoComAcesso): string | null {
  return session?.user?.acessoAdmin ? MSG_BLOQUEADO_ACESSO_ADMIN : null;
}
