import { AvaliacoesTable } from "@/components/tenant/avaliacoes-table";
import { AvaliacoesWelcomeExperience } from "@/components/tenant/avaliacoes-welcome-experience";
import { ModuloVazioPagina } from "@/components/tenant/modulo-vazio";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { buscarAvaliacoesPaginadas } from "@/lib/avaliacoes-listagem";
import { shouldShowAvaliacoesWelcome } from "@/lib/avaliacoes-welcome-config";
import { getWelcomeJourneyProgress } from "@/lib/welcome-journey-progress";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { isUnidadeDiagnostico } from "@/lib/unidade-diagnostico";
import { headers } from "next/headers";
import { Star } from "lucide-react";

type AvaliacoesPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ page?: string; responder?: string }>;
};

function resolvePage(page?: string) {
  const parsed = Number.parseInt(page ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export default async function AvaliacoesPage({
  params,
  searchParams,
}: AvaliacoesPageProps) {
  const { tenant } = await params;
  const { page, responder } = await searchParams;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const avaliacoesPath = resolveTenantHref(basePath, "/avaliacoes");

  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [totalAvaliacoes, journeyProgress, diagnostico] = await Promise.all([
    prisma.avaliacao.count({ where: scopeWhere }),
    getWelcomeJourneyProgress(account.id),
    isUnidadeDiagnostico(account.id, unidadeId),
  ]);

  // Conta vinda do diagnóstico: sem jornada, só o empty state explicativo.
  if (diagnostico && totalAvaliacoes === 0) {
    return (
      <ModuloVazioPagina
        context="avaliacoes"
        titulo="Avaliações"
        icone={<Star />}
        texto="Cadastre avaliações dos seus clientes e acompanhe a reputação da barbearia."
        botao="Cadastrar avaliação"
        href={resolveTenantHref(basePath, "/avaliacoes/novo")}
      />
    );
  }

  if (shouldShowAvaliacoesWelcome(totalAvaliacoes)) {
    return (
      <main>
        <AvaliacoesWelcomeExperience
          basePath={basePath}
          nicho={account.nicho}
          avaliacoes={[]}
          journeyProgress={journeyProgress}
        />
      </main>
    );
  }

  const requestedPage = resolvePage(page);

  const [listagem, porNota, semResposta] = await Promise.all([
    buscarAvaliacoesPaginadas(account.id, { page: requestedPage }),
    prisma.avaliacao.groupBy({ by: ["nota"], where: scopeWhere, _count: { _all: true } }),
    prisma.avaliacao.count({ where: { ...scopeWhere, OR: [{ resposta: null }, { resposta: "" }] } }),
  ]);

  return (
    <main>
      <section>
        <PageHeader
          title="Avaliações"
          actions={
            <Button
              href={resolveTenantHref(basePath, "/avaliacoes/novo")}
            >
              Nova avaliação
            </Button>
          }
        />

        <div>
          <AvaliacoesTable
            tenantSlug={tenant}
            basePath={basePath}
            avaliacoesPath={avaliacoesPath}
            avaliacoes={listagem.avaliacoes}
            page={listagem.page}
            totalPages={listagem.totalPages}
            totalItems={listagem.totalItems}
            notas={porNota.map((n) => ({ nota: n.nota, total: n._count._all }))}
            semResposta={semResposta}
            responderId={responder}
          />
        </div>
      </section>
    </main>
  );
}
