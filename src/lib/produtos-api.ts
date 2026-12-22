export function produtosApiUrl(tenantSlug: string, path = "") {
  const base = `/api/tenant/produtos${path}`;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}tenant=${encodeURIComponent(tenantSlug)}`;
}
