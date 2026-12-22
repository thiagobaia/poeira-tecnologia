import { AccountStatus } from "@/generated/prisma/client";
import { ACESSO_ADMIN_COOKIE, lerCookieAcessoAdmin } from "@/lib/acesso-admin";
import { capturarRef, registrarClique } from "@/lib/afiliado-captura";
import { tenantAcessoPermitidoPorAssinatura } from "@/lib/assinatura-acesso-server";
import { demoExpirada } from "@/lib/contato-frio";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";
import { lookupTenantAccount } from "@/lib/tenant-auth";
import { buildRootOrigin, resolveTenantSlug } from "@/lib/tenant";
import { resolveCustomDomain } from "@/lib/tenant-custom-domain";
import { UNIDADE_COOKIE_NAME } from "@/lib/unidade-cookie";
import { type NextRequest, NextResponse } from "next/server";

// --- Segurança: rate limit de tentativas de autenticação + proteção de cron ---
// Escopo deliberadamente restrito a rotas que nunca lidam com upload multipart
// (/api/auth, /api/tenant/auth, /api/cron, e POST em /login|/cadastro), para não
// reintroduzir o problema de body bufferizado descrito no comentário de `proxy()`
// abaixo. Um rate limit geral para todo /api/* precisaria ser aplicado dentro de
// cada route handler, não aqui, pelo mesmo motivo.

type RateLimitEntry = { count: number; resetAt: number };

const AUTH_LIMIT = 10;
const AUTH_WINDOW_MS = 60_000;

const rateLimitStore = new Map<string, RateLimitEntry>();

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore) {
    if (entry.resetAt <= now) {
      rateLimitStore.delete(key);
    }
  }
}, 60_000);

function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { limited: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { limited: false, retryAfterSeconds: 0 };
  }

  entry.count += 1;
  rateLimitStore.set(key, entry);

  if (entry.count > limit) {
    return {
      limited: true,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  return { limited: false, retryAfterSeconds: 0 };
}

function rateLimitedResponse(retryAfterSeconds: number): NextResponse {
  const response = NextResponse.json(
    { error: "Muitas tentativas. Aguarde um momento." },
    { status: 429 },
  );
  response.headers.set("Retry-After", String(retryAfterSeconds));
  return response;
}

function isCronRoute(pathname: string): boolean {
  return pathname.startsWith("/api/cron/");
}

function isAuthAttempt(pathname: string, method: string): boolean {
  // Só a submissão de credenciais do NextAuth conta como "tentativa" — o restante
  // de /api/auth/* (session, csrf, providers) é lido automaticamente em toda
  // navegação pelo SessionProvider e não deve ser throttled como brute-force.
  if (pathname === "/api/auth/callback/credentials" && method === "POST") {
    return true;
  }
  if (pathname.startsWith("/api/tenant/auth/")) {
    return true;
  }
  // Página de login/cadastro só conta como "tentativa" no POST (Server Action de
  // submit), não na navegação normal (GET) da página.
  return method === "POST" && (pathname === "/login" || pathname.startsWith("/cadastro"));
}

const SENSITIVE_API_LIMIT = 30;

function isSensitiveApi(pathname: string, method: string): boolean {
  if (pathname.startsWith("/api/verificar-email")) {
    return true;
  }
  if (pathname.startsWith("/api/checkout/")) {
    return true;
  }
  if (pathname.startsWith("/api/nominatim/")) {
    return true;
  }
  return pathname.startsWith("/api/store/") && method === "POST";
}
// --- fim da seção de segurança ---

/** Rotas liberadas durante modo manutenção (visitantes públicos são bloqueados). */
const MANUTENCAO_ALLOWLIST = [
  "/admin",
  "/login",
  "/signout",
  "/manutencao",
  "/dashboard",
  "/meu-plano",
  "/checkout",
  "/comercial",
  "/atendimento",
  "/gestao",
  "/financeiro",
  "/marketing",
  "/tecnico",
  "/afiliados/painel",
];

function caminhoLiberadoNaManutencao(pathname: string) {
  return MANUTENCAO_ALLOWLIST.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Proxy de roteamento de tenant.
 *
 * NÃO consumir o body aqui (formData / text / json da request,
 * nem leitura do stream). Uploads multipart precisam do body intacto.
 *
 * Rotas /api/* ficam fora do matcher — se o proxy der match, o Next
 * clona/bufferiza o body e pode corromper upload (Unexpected end of form /
 * formData incompleto), quebrando /api/perfil/foto e /api/tenant/.../upload.
 */
export async function proxy(request: NextRequest) {
  const response = await rotear(request);
  // "Acessar como cliente": cookie adulterado ou vencido é apagado.
  const acessoAdmin = request.cookies.get(ACESSO_ADMIN_COOKIE)?.value;
  if (acessoAdmin && !lerCookieAcessoAdmin(acessoAdmin)) {
    response.cookies.set(ACESSO_ADMIN_COOKIE, "", {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });
  }
  return response;
}

/** Cabeçalho que o proxy põe ao servir a prévia no subdomínio (a rota /p/ não redireciona). */
const CABECALHO_PREVIA = "x-plataforma-previa";

/**
 * Subdomínio que ainda é só prévia (sem conta): a home mostra a prévia, o
 * resto (login, painel, API de agendamento) responde 404. Arquivo (com extensão) segue normal.
 */
async function rotaDaPrevia(request: NextRequest, slug: string): Promise<NextResponse | null> {
  const sub = await prisma.subdominio
    .findUnique({ where: { slug }, select: { accountId: true, previa: { select: { slug: true } } } })
    .catch(() => null);
  if (!sub?.previa || sub.accountId) return null;
  const { pathname } = request.nextUrl;
  if (/\.[a-z0-9]+$/i.test(pathname)) return NextResponse.next();
  if (pathname !== "/") {
    // Prévia serve só a página pública: login, dashboard e demais rotas = 404 limpo.
    return new NextResponse("Página não encontrada.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex, nofollow" },
    });
  }
  const url = request.nextUrl.clone();
  url.pathname = `/p/${sub.previa.slug}`;
  const cabecalhos = new Headers(request.headers);
  cabecalhos.set(CABECALHO_PREVIA, "1");
  const res = NextResponse.rewrite(url, { request: { headers: cabecalhos } });
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

async function rotear(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // Cron: exige secret válido (query param ou Authorization: Bearer) antes de
  // qualquer outra coisa. Rotas de cron não passam pelo roteamento de tenant.
  if (isCronRoute(pathname)) {
    const secret = process.env.CRON_SECRET;
    const fromQuery = request.nextUrl.searchParams.get("secret");
    const authHeader = request.headers.get("authorization");
    const fromBearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    const provided = fromQuery ?? fromBearer;

    if (!secret || provided !== secret) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    return NextResponse.next();
  }

  const authAttempt = isAuthAttempt(pathname, request.method);
  const sensitiveApi = isSensitiveApi(pathname, request.method);
  if (authAttempt || sensitiveApi) {
    const ip = getClientIp(request);
    const { limited, retryAfterSeconds } = checkRateLimit(
      `${authAttempt ? "auth" : "api"}:${ip}`,
      authAttempt ? AUTH_LIMIT : SENSITIVE_API_LIMIT,
      AUTH_WINDOW_MS,
    );
    if (limited) {
      return rateLimitedResponse(retryAfterSeconds);
    }
  }

  // Auth, store e demais APIs no matcher existem para rate limit.
  // Reescrever /api/* para /app/[tenant]/api/* 404 e quebra
  // horários da store e o /api/auth/session do Auth.js.
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const host = request.headers.get("host");
  let tenant = resolveTenantSlug(host, request.headers);

  if (!tenant && host) {
    const customDomain = await resolveCustomDomain(host);
    if (customDomain.kind === "pending_unit") {
      if (pathname === "/dominio-pendente") {
        return NextResponse.next();
      }
      const pendenteUrl = request.nextUrl.clone();
      pendenteUrl.pathname = "/dominio-pendente";
      pendenteUrl.search = "";
      return NextResponse.rewrite(pendenteUrl);
    }
    if (customDomain.kind === "resolved") {
      tenant = customDomain.slug;
    }
  }

  if (
    !tenant ||
    pathname.startsWith("/app/") ||
    pathname.startsWith("/_next/")
  ) {
    if (!tenant && !caminhoLiberadoNaManutencao(pathname)) {
      try {
        const config = await getPlatformConfig();
        if (config.modoManutencao) {
          const manutencaoUrl = request.nextUrl.clone();
          manutencaoUrl.pathname = "/manutencao";
          manutencaoUrl.search = "";
          return NextResponse.rewrite(manutencaoUrl);
        }
      } catch {
        // Se o banco falhar, não derruba o site público.
      }
    }

    if (!tenant && request.nextUrl.searchParams.has("ref")) {
      const response = NextResponse.next();
      const captura = await capturarRef(request, response);
      if (captura) await registrarClique(request, captura);
      return response;
    }
    return NextResponse.next();
  }

  const result = await lookupTenantAccount(tenant);
  if (!result) {
    const previa = await rotaDaPrevia(request, tenant);
    if (previa) return previa;
  }
  const account = result?.account ?? null;
  const unidade = result?.unidade ?? null;

  let accountFound = Boolean(account);
  let accountStatus = account?.status ?? null;
  let acessoProvisorio = false;

  // Demo do contato frio: no ar sem plano (antes da máquina de estados) e
  // fora do Google. Expirada, só "Página indisponível".
  const demo = Boolean(account?.isDemo);
  if (account && demo && demoExpirada(account) && !pathname.startsWith("/api/")) {
    const indisponivelUrl = request.nextUrl.clone();
    indisponivelUrl.pathname = `/app/${tenant}/indisponivel`;
    const res = NextResponse.rewrite(indisponivelUrl);
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  if (account && !demo) {
    const acesso = await tenantAcessoPermitidoPorAssinatura(
      account.id,
      account.status,
    );
    accountFound = acesso.permitido;
    accountStatus = acesso.status;
    account.status = acesso.status;
    acessoProvisorio = acesso.acessoProvisorio;
  }

  if (!accountFound || !account) {
    console.error("[proxy] tenant routing failed", {
      host,
      slug: tenant,
      pathname,
      accountFound,
      accountStatus,
    });
    const rootUrl = new URL(buildRootOrigin(host));
    rootUrl.pathname = "/";
    rootUrl.search = "";
    return NextResponse.redirect(rootUrl);
  }

  const trialVencido =
    !demo &&
    !acessoProvisorio &&
    (account.status === AccountStatus.VENCIDO ||
      (account.status === AccountStatus.TRIAL &&
        account.trialExpiraEm !== null &&
        account.trialExpiraEm < new Date()));

  const rotaPublica =
    pathname === "/" ||
    pathname === "/login" ||
    pathname.startsWith("/api/");

  if (trialVencido && !rotaPublica) {
    const trialVencidoUrl = request.nextUrl.clone();
    trialVencidoUrl.pathname = `/app/${tenant}/trial-vencido`;
    return NextResponse.rewrite(trialVencidoUrl);
  }

  const rewriteUrl = request.nextUrl.clone();
  rewriteUrl.pathname =
    pathname === "/" ? `/app/${tenant}` : `/app/${tenant}${pathname}`;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-plataforma-tenant", tenant);

  const response = NextResponse.rewrite(rewriteUrl, {
    request: { headers: requestHeaders },
  });
  response.headers.set("x-plataforma-tenant", tenant);
  if (demo) response.headers.set("X-Robots-Tag", "noindex, nofollow");

  const cookieUnidadeId = request.cookies.get(UNIDADE_COOKIE_NAME)?.value;

  let unidadeIdFinal = unidade?.id ?? null;
  if (cookieUnidadeId) {
    const unidadeValida = await prisma.unidade.findFirst({
      where: {
        id: cookieUnidadeId,
        accountId: account.id,
        ativa: true,
        subdominio: { slug: tenant },
      },
      select: { id: true },
    });
    if (unidadeValida) {
      unidadeIdFinal = unidadeValida.id;
    }
  }

  if (unidadeIdFinal) {
    response.headers.set("x-unidade-id", unidadeIdFinal);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Exclui api/ do proxy: evita buffer/clone do body em uploads multipart.
     * Tenant routing não precisa interceptar /api/*.
     */
    "/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    /*
     * Exceções acima: rotas de auth e cron nunca lidam com upload multipart,
     * então podem passar pelo proxy com segurança para rate limit / secret check.
     */
    "/api/auth/:path*",
    "/api/tenant/auth/:path*",
    "/api/cron/:path*",
    "/api/verificar-email/:path*",
    "/api/checkout/:path*",
    "/api/nominatim/:path*",
    "/api/store/:path*",
  ],
};
