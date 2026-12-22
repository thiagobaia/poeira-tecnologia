import { ProfissionalForm } from "@/components/tenant/profissional-form";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  getUnidadeNichoContext,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { mapHorariosFuncionamentoPorDia } from "@/lib/validations/profissional-horario";
import { headers } from "next/headers";

type NovoProfissionalPageProps = {
  params: Promise<{ tenant: string }>;
};

export default async function NovoProfissionalPage({
  params,
}: NovoProfissionalPageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const [{ scopeId, scopeType }, nichoContext] = await Promise.all([
    resolveQueryScope(account.id),
    getUnidadeNichoContext(account.id),
  ]);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const horariosFuncionamento = await prisma.horarioFuncionamento.findMany({
    where: scopeWhere,
  });

  return (
    <main>
      <ProfissionalForm
        tenantSlug={tenant}
        basePath={basePath}
        mode="create"
        nicho={nichoContext.nicho ?? account.nicho}
        subSegmento={nichoContext.subSegmento}
        horariosFuncionamento={mapHorariosFuncionamentoPorDia(horariosFuncionamento)}
      />
    </main>
  );
}
