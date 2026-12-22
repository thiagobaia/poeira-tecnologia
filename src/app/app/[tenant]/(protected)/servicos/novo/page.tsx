import { requireTenantUser } from "@/lib/auth-guards";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ combo?: string; servicoA?: string; servicoB?: string }>;
};

export default async function NovoServicoRedirectPage({
  params,
  searchParams,
}: PageProps) {
  const { tenant } = await params;
  const query = await searchParams;
  await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const qs = new URLSearchParams();
  if (query.combo) qs.set("combo", query.combo);
  if (query.servicoA) qs.set("servicoA", query.servicoA);
  if (query.servicoB) qs.set("servicoB", query.servicoB);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  redirect(resolveTenantHref(basePath, `/catalogo/servicos/novo${suffix}`));
}
