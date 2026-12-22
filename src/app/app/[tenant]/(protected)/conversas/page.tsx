import { ConversasView } from "@/components/tenant/conversas/conversas-view";
import { requireTenantUser } from "@/lib/auth-guards";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import type { Metadata } from "next";
import { headers } from "next/headers";

export const metadata: Metadata = { title: "Conversas" };

export default async function ConversasPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ abrir?: string }>;
}) {
  const { tenant } = await params;
  const { abrir } = await searchParams;
  await requireTenantUser(tenant);
  const h = await headers();
  const base = getTenantBasePath(tenant, h, h.get("host"));
  return (
    <ConversasView
      key={abrir}
      tenant={tenant}
      abrirId={abrir}
      linkCliente={resolveTenantHref(base, "/clientes/")}
    />
  );
}
