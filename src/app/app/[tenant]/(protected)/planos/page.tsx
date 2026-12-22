import { requireTenantUser } from "@/lib/auth-guards";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type PlanosPageProps = {
  params: Promise<{ tenant: string }>;
};

/**
 * A tela de "Pacotes" (antigos Planos) foi absorvida pelo Catálogo (Parte 4 do brief).
 * Mantemos o redirect pra preservar links antigos.
 */
export default async function PlanosPage({ params }: PlanosPageProps) {
  const { tenant } = await params;
  await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  redirect(resolveTenantHref(basePath, "/clube"));
}
