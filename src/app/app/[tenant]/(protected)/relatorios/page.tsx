import { requireTenantUser } from "@/lib/auth-guards";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type RelatoriosPageProps = {
  params: Promise<{ tenant: string }>;
};

/**
 * A tela de Relatórios foi absorvida como aba do Financeiro (Parte 5 do brief).
 * Mantemos o redirect pra preservar links antigos.
 */
export default async function RelatoriosPage({ params }: RelatoriosPageProps) {
  const { tenant } = await params;
  await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  redirect(resolveTenantHref(basePath, "/financeiro?tab=relatorios"));
}
