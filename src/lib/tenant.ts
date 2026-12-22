const DEFAULT_ROOT_DOMAIN = "poeira.tech";

export function getRootDomain(): string {
  return process.env.ROOT_DOMAIN ?? DEFAULT_ROOT_DOMAIN;
}

/** URL de origem do site institucional (sem subdomínio de tenant). */
export function buildRootOrigin(host: string | null): string {
  const hostname = host?.split(":")[0].toLowerCase() ?? "";

  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".localhost")
  ) {
    const port = host?.split(":")[1] ?? "3000";
    return `http://localhost:${port}`;
  }

  return `https://${getRootDomain()}`;
}

/**
 * Origem do site/painel do tenant no subdomínio ({slug}.poeira.tech).
 * `referencia` é um host ou URL da plataforma — só decide local x produção.
 */
export function buildTenantOrigin(slug: string, referencia: string | null): string {
  const semProtocolo = (referencia ?? "").replace(/^https?:\/\//, "").split("/")[0];
  const [hostname = "", porta] = semProtocolo.toLowerCase().split(":");
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".localhost")
  ) {
    return `http://${slug}.localhost:${porta ?? "3000"}`;
  }
  return `https://${slug}.${getRootDomain()}`;
}

/**
 * Extrai o slug do tenant a partir do host (sem porta).
 * Retorna null para o domínio principal ou localhost sem subdomínio.
 */
export function extractTenantSlugFromHost(host: string): string | null {
  const hostname = host.split(":")[0].toLowerCase();

  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return null;
  }

  if (hostname.endsWith(".localhost")) {
    const slug = hostname.slice(0, -".localhost".length);
    return slug && slug !== "www" ? slug : null;
  }

  const rootDomain = getRootDomain();

  if (hostname === rootDomain || hostname === `www.${rootDomain}`) {
    return null;
  }

  const suffix = `.${rootDomain}`;
  if (hostname.endsWith(suffix)) {
    const slug = hostname.slice(0, -suffix.length);
    if (!slug || slug === "www" || slug.includes(".")) {
      return null;
    }
    return slug;
  }

  return null;
}

/**
 * Host da plataforma Poeira Tecnologia (sem subdomínio de tenant e sem domínio próprio).
 */
export function isPlatformHost(host: string): boolean {
  const hostname = host.split(":")[0].toLowerCase();
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return true;
  }
  const rootDomain = getRootDomain();
  return hostname === rootDomain || hostname === `www.${rootDomain}`;
}

/**
 * Resolve o slug do tenant a partir dos headers da requisição.
 * Em desenvolvimento, aceita o header X-Tenant-Slug para simular subdomínio.
 * Em domínio próprio, o proxy injeta `x-plataforma-tenant`.
 */
export function resolveTenantSlug(
  host: string | null,
  headers: Headers,
): string | null {
  if (process.env.NODE_ENV === "development") {
    const devSlug = headers.get("x-tenant-slug")?.trim().toLowerCase();
    if (devSlug) {
      return devSlug;
    }
  }

  if (host && !isPlatformHost(host)) {
    const injected = headers.get("x-plataforma-tenant")?.trim().toLowerCase();
    if (injected) {
      return injected;
    }
  }

  if (!host) {
    return null;
  }

  return extractTenantSlugFromHost(host);
}

/**
 * Visitante está no host do tenant: subdomínio Poeira Tecnologia, `*.localhost` ou domínio próprio.
 */
export function isOnTenantHost(
  host: string | null,
  headers: Headers,
  tenantSlug: string,
): boolean {
  return resolveTenantSlug(host, headers) === tenantSlug;
}
