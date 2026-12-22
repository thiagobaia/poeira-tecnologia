import { requireTenantUserApi } from "@/lib/auth-guards";

export async function resolveProdutosTenant(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenant = searchParams.get("tenant")?.trim();
  if (!tenant) return null;
  return requireTenantUserApi(tenant);
}
