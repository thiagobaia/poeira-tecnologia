import { AvaliacaoForm } from "@/components/tenant/avaliacao-form";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { headers } from "next/headers";

type NovaAvaliacaoPageProps = {
  params: Promise<{ tenant: string }>;
};

export default async function NovaAvaliacaoPage({
  params,
}: NovaAvaliacaoPageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const clientes = await prisma.cliente.findMany({
    where: buildScopeWhere(scopeId, scopeType),
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });

  return (
    <main>
      <PageHeader
        voltar={{ href: resolveTenantHref(basePath, "/avaliacoes"), label: "Voltar para avaliações" }}
        title="Nova avaliação"
      />
      <Panel>
        <AvaliacaoForm
          tenantSlug={tenant}
          basePath={basePath}
          clientes={clientes.map((cliente) => ({
            value: cliente.id,
            label: cliente.nome,
          }))}
        />
      </Panel>
    </main>
  );
}
