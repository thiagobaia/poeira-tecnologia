export function getTenantAppPath(
  tenantSlug: string,
  subpath: string,
  _unidadeId?: string | null,
): string {
  const normalized = subpath.startsWith("/") ? subpath : `/${subpath}`;
  return `/app/${tenantSlug}${normalized}`;
}
