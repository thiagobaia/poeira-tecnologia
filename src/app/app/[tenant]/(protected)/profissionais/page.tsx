import { ProfissionaisPage } from "@/components/tenant/profissionais/profissionais-page";
import { ProfissionaisWelcomeExperience } from "@/components/tenant/profissionais-welcome-experience";
import {
  PROFISSIONAIS_WELCOME_GHOST_SLOTS,
  shouldShowProfissionaisWelcome,
} from "@/lib/profissionais-welcome-config";
import { getWelcomeJourneyProgress } from "@/lib/welcome-journey-progress";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { isUnidadeDiagnostico } from "@/lib/unidade-diagnostico";
import { getResultadoMesProfissionais } from "@/lib/profissionais-mes";
import { headers } from "next/headers";

type ProfissionaisPageProps = {
  params: Promise<{ tenant: string }>;
};

export default async function ProfissionaisListPage({ params }: ProfissionaisPageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [totalProfissionais, profissionaisWelcome, journeyProgress, diagnostico] = await Promise.all([
    prisma.profissional.count({ where: scopeWhere }),
    prisma.profissional.findMany({
      where: scopeWhere,
      orderBy: { nome: "asc" },
      take: PROFISSIONAIS_WELCOME_GHOST_SLOTS,
      select: {
        id: true,
        nome: true,
        especialidade: true,
        ativo: true,
        percentualComissao: true,
      },
    }),
    getWelcomeJourneyProgress(account.id),
    isUnidadeDiagnostico(account.id, unidadeId),
  ]);

  if (!diagnostico && shouldShowProfissionaisWelcome(totalProfissionais)) {
    return (
      <main>
        <ProfissionaisWelcomeExperience
          basePath={basePath}
          nicho={account.nicho}
          profissionais={profissionaisWelcome.map((profissional) => ({
            id: profissional.id,
            nome: profissional.nome,
            especialidade: profissional.especialidade,
            ativo: profissional.ativo,
            percentualComissao: profissional.percentualComissao
              ? Number(profissional.percentualComissao)
              : null,
          }))}
          journeyProgress={journeyProgress}
        />
      </main>
    );
  }

  const [profissionais, horariosFuncionamento, resultadoMes] = await Promise.all([
    prisma.profissional.findMany({
      where: scopeWhere,
      include: { horariosTrabalho: true },
      orderBy: { nome: "asc" },
    }),
    prisma.horarioFuncionamento.findMany({
      where: scopeWhere,
      select: { diaSemana: true },
    }),
    // Comissão do mês na própria linha da equipe (antes só no fim do Financeiro).
    getResultadoMesProfissionais(account.id),
  ]);

  return (
    <main>
      <section>
        <ProfissionaisPage
          tenantSlug={tenant}
          basePath={basePath}
          nicho={account.nicho}
          profissionais={profissionais.map((profissional) => ({
            id: profissional.id,
            nome: profissional.nome,
            especialidade: profissional.especialidade,
            ativo: profissional.ativo,
            foto: profissional.foto,
            percentualComissao: profissional.percentualComissao
              ? Number(profissional.percentualComissao)
              : null,
            diasTrabalho: (profissional.segueHorarioUnidade
              ? horariosFuncionamento
              : profissional.horariosTrabalho
            ).map((h) => h.diaSemana),
            faturouMes: resultadoMes.get(profissional.id)?.faturou ?? 0,
            comissaoMes: resultadoMes.get(profissional.id)?.comissao ?? 0,
          }))}
        />
      </section>
    </main>
  );
}
