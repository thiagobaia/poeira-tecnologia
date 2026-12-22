import { requireTenantUser } from "@/lib/auth-guards";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ tenant: string; id: string }>;
};

export default async function EditarServicoRedirectPage({ params }: PageProps) {
  const { tenant, id } = await params;
  await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  redirect(resolveTenantHref(basePath, `/catalogo/servicos/${id}/editar`));
}
