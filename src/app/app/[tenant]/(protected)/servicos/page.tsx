import { requireTenantUser } from "@/lib/auth-guards";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type ServicosPageProps = {
  params: Promise<{ tenant: string }>;
};

/**
 * A tela de "Serviços" foi absorvida pela nova página de Catálogo (Parte 4 do brief).
 * Mantemos o redirect para preservar links antigos.
 */
export default async function ServicosPage({ params }: ServicosPageProps) {
  const { tenant } = await params;
  await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  redirect(resolveTenantHref(basePath, "/catalogo?tab=servicos"));
}
