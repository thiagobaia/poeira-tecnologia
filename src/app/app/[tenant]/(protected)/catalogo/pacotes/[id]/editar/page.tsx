import { CatalogoFormShell } from "@/components/tenant/catalogo/catalogo-form-shell";
import { PlanoForm } from "@/components/tenant/planos/plano-form";
import { requireTenantUser } from "@/lib/auth-guards";
import { serializePlano } from "@/lib/planos-server";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ tenant: string; id: string }>;
};

export default async function CatalogoEditarPacotePage({ params }: PageProps) {
  const { tenant, id } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const servicoScopeWhere = buildScopeWhereWithLegacy(
    account.id,
    scopeId,
    scopeType,
  );

  const [plano, servicos] = await Promise.all([
    prisma.plano.findFirst({
      where: { id, ...scopeWhere },
      include: {
        servicos: {
          include: { servico: { select: { id: true, nome: true } } },
        },
        _count: { select: { assinaturas: true } },
      },
    }),
    prisma.servico.findMany({
      where: { ...servicoScopeWhere, ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, preco: true, duracaoMinutos: true },
    }),
  ]);

  if (!plano) notFound();

  return (
    <CatalogoFormShell
      basePath={basePath}
      tab="pacotes"
      title="Editar plano do clube"
    >
      <PlanoForm
        tenantSlug={tenant}
        plano={serializePlano(plano, plano._count.assinaturas)}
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
