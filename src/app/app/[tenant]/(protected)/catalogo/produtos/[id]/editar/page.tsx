import { CatalogoFormShell } from "@/components/tenant/catalogo/catalogo-form-shell";
import { ProdutoForm } from "@/components/tenant/produtos/produto-form";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { serializeProduto } from "@/lib/produtos-server";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ tenant: string; id: string }>;
};

export default async function CatalogoEditarProdutoPage({ params }: PageProps) {
  const { tenant, id } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [produto, categorias] = await Promise.all([
    prisma.produto.findFirst({
      where: { id, ...scopeWhere },
      include: {
        categoria: true,
        variacoes: { orderBy: { nome: "asc" } },
        _count: { select: { vendas: true, reservas: true } },
      },
    }),
    prisma.produtoCategoria.findMany({
      where: scopeWhere,
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
  ]);

  if (!produto) notFound();

  return (
    <CatalogoFormShell
      basePath={basePath}
      tab="produtos"
      title="Editar produto"
    >
      <ProdutoForm
        tenantSlug={tenant}
        produto={serializeProduto(produto, { total30d: 0, ultimaVenda: null })}
        categorias={categorias}
        cancelHref={resolveTenantHref(basePath, "/catalogo?tab=produtos")}
      />
    </CatalogoFormShell>
  );
}
