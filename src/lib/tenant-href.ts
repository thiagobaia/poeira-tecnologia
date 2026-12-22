import { extractTenantSlugFromHost } from "@/lib/tenant";

export function resolveTenantHref(basePath: string, subpath: string): string {
  if (!subpath || subpath === "/") {
    return basePath === "/" ? "/" : basePath;
  }

  const normalized = subpath.startsWith("/") ? subpath : `/${subpath}`;
  return basePath === "/" ? normalized : `${basePath}${normalized}`;
}

/** Base path canônico visível no browser (subdomínio → `/`, path direto → `/app/[tenant]`). */
export function resolveTenantBasePathFromBrowser(): string {
  if (typeof window === "undefined") {
    return "/";
  }

  if (extractTenantSlugFromHost(window.location.host)) {
    return "/";
  }

  const appMatch = window.location.pathname.match(/^\/app\/([^/]+)/);
  return appMatch ? `/app/${appMatch[1]}` : "/";
}

/** Resolve href no browser usando a rota canônica visível (subdomínio ou /app/[tenant]). */
export function resolveTenantHrefFromBrowser(subpath: string): string {
  return resolveTenantHref(resolveTenantBasePathFromBrowser(), subpath);
}
