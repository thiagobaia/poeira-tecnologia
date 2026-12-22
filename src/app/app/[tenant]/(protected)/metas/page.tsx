import { MetasView } from "@/components/tenant/metas-view";
import { requireTenantUser } from "@/lib/auth-guards";
import { getHistoricoMetas, getMetaAtiva } from "@/lib/metas-caixinha";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { headers } from "next/headers";

type MetasPageProps = {
  params: Promise<{ tenant: string }>;
};

export default async function MetasPage({ params }: MetasPageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const h = await headers();
  const basePath = getTenantBasePath(tenant, h, h.get("host"));
  const { unidadeId } = await resolveQueryScope(account.id);
  const unidade = unidadeId
    ? await prisma.unidade.findFirst({
        where: { id: unidadeId, accountId: account.id },
        select: { id: true, diagnosticoRespostas: true },
      })
    : null;

  if (!unidade) {
    return <MetasView tenantSlug={tenant} basePath={basePath} meta={null} historico={[]} />;
  }

  const [meta, historico] = await Promise.all([
    getMetaAtiva(unidade.id, unidade.diagnosticoRespostas),
    getHistoricoMetas(unidade.id),
  ]);

  return (
    <MetasView
      tenantSlug={tenant}
      basePath={basePath}
      meta={meta}
      historico={historico}
    />
  );
}
