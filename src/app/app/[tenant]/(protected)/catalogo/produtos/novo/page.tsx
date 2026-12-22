import { CatalogoFormShell } from "@/components/tenant/catalogo/catalogo-form-shell";
import { ProdutoForm } from "@/components/tenant/produtos/produto-form";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { headers } from "next/headers";

type PageProps = {
  params: Promise<{ tenant: string }>;
};

export default async function CatalogoNovoProdutoPage({ params }: PageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const categorias = await prisma.produtoCategoria.findMany({
    where: scopeWhere,
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });

  return (
    <CatalogoFormShell
      basePath={basePath}
      tab="produtos"
      title="Novo produto"
    >
      <ProdutoForm
        tenantSlug={tenant}
        categorias={categorias}
        cancelHref={resolveTenantHref(basePath, "/catalogo?tab=produtos")}
      />
    </CatalogoFormShell>
  );
}
