/**
 * Captura do ?ref= no proxy (páginas públicas). Grava o cookie `plataforma_ref`
 * (httpOnly, lax, 60 dias) com código, sub, UTMs, página de entrada e data.
 *
 * - Vale o último clique: um ?ref= válido sempre sobrescreve o cookie.
 * - Navegação interna com o mesmo ?ref= e sem sub/UTM não apaga a campanha
 *   gravada (ex.: /cadastro/negocio redireciona para a landing com ?ref=).
 * - Código inexistente ou afiliado bloqueado: ignora, sem quebrar a página.
 */
import { createHash } from "node:crypto";

import type { NextRequest, NextResponse } from "next/server";

import {
  AFILIADO_REF_COOKIE,
  AFILIADO_REF_MAX_AGE_SECONDS,
  lerRefCookie,
  refDaUrl,
  refTemCampanha,
  serializarRef,
  type RefIndicacao,
} from "@/lib/afiliado-ref";
import { prisma } from "@/lib/prisma";

type AfiliadoValido = { id: string } | null;
const CACHE_MS = 5 * 60_000;
const cacheCodigos = new Map<string, { valor: AfiliadoValido; ate: number }>();

/** Afiliado do código, se puder receber indicação. Cache curto em memória. */
export async function afiliadoDoCodigo(codigo: string): Promise<AfiliadoValido> {
  const agora = Date.now();
  const c = cacheCodigos.get(codigo);
  if (c && c.ate > agora) return c.valor;
  const a = await prisma.afiliado.findUnique({
    where: { codigoIndicacao: codigo },
    select: { id: true, status: true },
  });
  const valor = a && a.status !== "BLOQUEADO" ? { id: a.id } : null;
  if (cacheCodigos.size > 5000) cacheCodigos.clear();
  cacheCodigos.set(codigo, { valor, ate: agora + CACHE_MS });
  return valor;
}

export type CapturaRef = { ref: RefIndicacao; afiliadoId: string; novaCampanha: boolean };

/**
 * Lê o ?ref= da requisição, valida e grava o cookie na resposta.
 * Devolve o que foi capturado (para registrar o clique) ou null.
 */
export async function capturarRef(request: NextRequest, response: NextResponse): Promise<CapturaRef | null> {
  const ref = refDaUrl(request.nextUrl);
  if (!ref) return null;
  let afiliado: AfiliadoValido = null;
  try {
    afiliado = await afiliadoDoCodigo(ref.codigo);
  } catch {
    return null; // banco fora: não derruba a página
  }
  if (!afiliado) return null;

  const atual = lerRefCookie(request.cookies.get(AFILIADO_REF_COOKIE)?.value);
  const mesmaCampanha = atual?.codigo === ref.codigo && !refTemCampanha(ref);
  if (mesmaCampanha && atual) return { ref: atual, afiliadoId: afiliado.id, novaCampanha: false };

  response.cookies.set(AFILIADO_REF_COOKIE, serializarRef(ref), {
    maxAge: AFILIADO_REF_MAX_AGE_SECONDS,
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  return { ref, afiliadoId: afiliado.id, novaCampanha: true };
}

// ---------------------------------------------------------------- Cliques

const DEDUPE_MS = 30 * 60_000;
/** Teto de cliques gravados por IP (todos os afiliados) por janela. */
const LIMITE_IP = 20;
const JANELA_IP_MS = 10 * 60_000;
const limitePorIp = new Map<string, { n: number; ate: number }>();

/** Robôs de prévia de link e rastreadores não contam clique. */
const ROBO = /bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp|telegram|discord|slack|twitter|linkedin|embedly|preview|headless|lighthouse|pingdom|curl|wget|python|go-http|axios|node-fetch/i;

function ipDaRequisicao(request: NextRequest): string {
  const f = request.headers.get("x-forwarded-for");
  return (f ? f.split(",")[0]?.trim() : null) || request.headers.get("x-real-ip") || "desconhecido";
}

/** sha256(sal + ip). O IP cru nunca é gravado. */
export function hashIp(ip: string): string {
  const sal = process.env.AFILIADO_IP_SALT || process.env.AUTH_SECRET || "plataforma-afiliados";
  return createHash("sha256").update(`${sal}:${ip}`).digest("hex");
}

function estourouLimite(ipHash: string): boolean {
  const agora = Date.now();
  const e = limitePorIp.get(ipHash);
  if (!e || e.ate <= agora) {
    if (limitePorIp.size > 20_000) limitePorIp.clear();
    limitePorIp.set(ipHash, { n: 1, ate: agora + JANELA_IP_MS });
    return false;
  }
  e.n += 1;
  return e.n > LIMITE_IP;
}

/** Chegada vinda do próprio site (redirecionamento interno com ?ref=) não é clique novo. */
function navegacaoInterna(request: NextRequest): boolean {
  const referer = request.headers.get("referer");
  if (!referer) return false;
  try {
    return new URL(referer).host === request.headers.get("host");
  } catch {
    return false;
  }
}

/**
 * Registra o clique da captura. Ignora robôs, prefetch, navegação interna,
 * excesso por IP (rate limit) e repetição do mesmo IP + afiliado + sub em 30 min.
 * Nunca lança: falha de banco não pode derrubar a página.
 */
export async function registrarClique(request: NextRequest, captura: CapturaRef): Promise<boolean> {
  try {
    if (request.method !== "GET") return false;
    const ua = request.headers.get("user-agent") ?? "";
    if (!ua || ROBO.test(ua)) return false;
    if (request.headers.get("next-router-prefetch") || request.headers.get("purpose") === "prefetch" || request.headers.get("sec-purpose")?.includes("prefetch")) return false;
    if (navegacaoInterna(request)) return false;

    const ipHash = hashIp(ipDaRequisicao(request));
    if (estourouLimite(ipHash)) return false;

    const { ref, afiliadoId } = captura;
    const recente = await prisma.afiliadoClique.findFirst({
      where: { afiliadoId, ipHash, sub: ref.sub, criadoEm: { gte: new Date(Date.now() - DEDUPE_MS) } },
      select: { id: true },
    });
    if (recente) return false;

    await prisma.$transaction([
      prisma.afiliadoClique.create({
        data: {
          afiliadoId,
          sub: ref.sub,
          destino: request.nextUrl.pathname.slice(0, 200),
          utmSource: ref.utm_source,
          utmMedium: ref.utm_medium,
          utmCampaign: ref.utm_campaign,
          utmContent: ref.utm_content,
          utmTerm: ref.utm_term,
          ipHash,
          userAgent: ua.slice(0, 300),
        },
      }),
      prisma.afiliado.update({ where: { id: afiliadoId }, data: { totalCliquesLink: { increment: 1 } } }),
    ]);
    return true;
  } catch (err) {
    console.error("[afiliado] clique não registrado", err);
    return false;
  }
}
