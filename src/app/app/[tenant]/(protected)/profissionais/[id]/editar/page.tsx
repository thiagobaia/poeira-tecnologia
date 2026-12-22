import { ProfissionalForm } from "@/components/tenant/profissional-form";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { dateToTimeString } from "@/lib/validations/profissional";
import { mapHorariosFuncionamentoPorDia } from "@/lib/validations/profissional-horario";
import {
  buildScopeWhere,
  getUnidadeNichoContext,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

type EditarProfissionalPageProps = {
  params: Promise<{ tenant: string; id: string }>;
};

export default async function EditarProfissionalPage({
  params,
}: EditarProfissionalPageProps) {
  const { tenant, id } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const [{ scopeId, scopeType }, nichoContext] = await Promise.all([
    resolveQueryScope(account.id),
    getUnidadeNichoContext(account.id),
  ]);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const profissional = await prisma.profissional.findFirst({
    where: { id, ...scopeWhere },
    include: { horariosTrabalho: true },
  });

  if (!profissional) {
    notFound();
  }

  const horariosFuncionamento = await prisma.horarioFuncionamento.findMany({
    where: scopeWhere,
  });

  return (
    <main>
      <ProfissionalForm
        tenantSlug={tenant}
        basePath={basePath}
        mode="edit"
        nicho={nichoContext.nicho ?? account.nicho}
        subSegmento={nichoContext.subSegmento}
        horariosFuncionamento={mapHorariosFuncionamentoPorDia(horariosFuncionamento)}
        profissional={{
          id: profissional.id,
          nome: profissional.nome,
          especialidade: profissional.especialidade,
          percentualComissao: profissional.percentualComissao?.toString() ?? null,
          ativo: profissional.ativo,
          foto: profissional.foto,
          almocoAtivo: profissional.almocoAtivo,
          almocoInicio: profissional.almocoInicio,
          almocoFim: profissional.almocoFim,
          horarios: profissional.horariosTrabalho.map((horario) => ({
            diaSemana: horario.diaSemana,
            horaInicio: dateToTimeString(horario.horaInicio),
            horaFim: dateToTimeString(horario.horaFim),
          })),
          segueHorarioUnidade: profissional.segueHorarioUnidade,
          tipoPrestador: profissional.tipoPrestador,
          cpf: profissional.cpf,
          cnpj: profissional.cnpj,
        }}
      />
    </main>
  );
}
