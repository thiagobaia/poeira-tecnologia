import { getTenantHomePath } from "@/lib/tenant-auth";
import { getTenantAppPath } from "@/lib/tenant-app-path";

export { getTenantAppPath };

/** ID de escopo para queries: unidade ativa ou account (fallback). */
export function resolveTenantScopeId(
  accountId: string,
  unidadeId?: string | null,
): string {
  return unidadeId ?? accountId;
}

export function getTenantBasePath(
  tenantSlug: string,
  headers: Headers,
  host: string | null,
  _unidadeId?: string | null,
): string {
  return getTenantHomePath(tenantSlug, headers, host);
}
