import { CatalogoFormShell } from "@/components/tenant/catalogo/catalogo-form-shell";
import { PlanoForm } from "@/components/tenant/planos/plano-form";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  buildScopeWhereWithLegacy,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { headers } from "next/headers";

type PageProps = {
  params: Promise<{ tenant: string }>;
};

export default async function CatalogoNovoPacotePage({ params }: PageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const servicoScopeWhere = buildScopeWhereWithLegacy(
    account.id,
    scopeId,
    scopeType,
  );

  const servicos = await prisma.servico.findMany({
    where: { ...servicoScopeWhere, ativo: true },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, preco: true, duracaoMinutos: true },
  });

  return (
    <CatalogoFormShell
      basePath={basePath}
      tab="pacotes"
      title="Novo plano do clube"
    >
      <PlanoForm
        tenantSlug={tenant}
        cancelHref={resolveTenantHref(basePath, "/clube")}
        servicos={servicos.map((s) => ({
          id: s.id,
          nome: s.nome,
          preco: Number(s.preco),
          duracaoMinutos: s.duracaoMinutos,
        }))}
      />
    </CatalogoFormShell>
  );
}
