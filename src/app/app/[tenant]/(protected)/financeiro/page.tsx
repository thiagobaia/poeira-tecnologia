import {
  FinanceiroTabs,
  type FinanceiroTab,
} from "@/components/tenant/financeiro-tabs";
import { FinanceiroRouteShell } from "@/components/tenant/financeiro-route-shell";
import { RegistroRapidoVazio } from "@/components/tenant/registro-rapido-vazio";
import { FinanceiroSobrou } from "@/components/tenant/financeiro-sobrou";
import { Relatorios } from "@/components/tenant/relatorios/relatorios";
import { toDateKeyBR } from "@/lib/agenda-date";
import { requireTenantUser } from "@/lib/auth-guards";
import { resolveFinanceiroWelcomeState } from "@/lib/financeiro-welcome-config";
import { getRelatoriosWelcomeProgress } from "@/lib/relatorios-welcome-progress";
import { prisma } from "@/lib/prisma";
import { getUnidadeDiagnostico } from "@/lib/unidade-diagnostico";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { headers } from "next/headers";
import { Wallet } from "lucide-react";

const TABS_VALIDAS = new Set<FinanceiroTab>([
  "resumo",
  "movimentacoes",
  "relatorios",
]);

function resolveTab(raw?: string): FinanceiroTab {
  if (raw && TABS_VALIDAS.has(raw as FinanceiroTab)) {
    return raw as FinanceiroTab;
  }
  return "resumo";
}

type FinanceiroPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export default async function FinanceiroPage({
  params,
  searchParams,
}: FinanceiroPageProps) {
  const { tenant } = await params;
  const { tab: tabRaw } = await searchParams;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const tab = resolveTab(tabRaw);

  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [profissionais, totalReceitas, unidade, diagnostico, totalMovimentos] = await Promise.all([
    prisma.profissional.findMany({
      where: { ...scopeWhere, ativo: true },
      orderBy: { nome: "asc" },
    }),
    prisma.movimentoFinanceiro.count({
      where: { ...scopeWhere, tipo: "RECEITA" },
    }),
    unidadeId
      ? prisma.unidade.findFirst({
          where: { id: unidadeId, accountId: account.id },
          select: { financeiroDesbloqueado: true, nicho: true, nome: true },
        })
      : Promise.resolve(null),
    getUnidadeDiagnostico(account.id, unidadeId),
    prisma.movimentoFinanceiro.count({ where: scopeWhere }),
  ]);

  // Barbearia vinda do diagnóstico: sem welcome/jornada, só empty state simples.
  if (diagnostico && totalMovimentos === 0) {
    const contasFixas = unidadeId
      ? await prisma.contaRecorrente.count({ where: { unidadeId, ativo: true } })
      : 0;
    return (
      <>
      <RegistroRapidoVazio
        titulo="Financeiro"
        context="financeiro"
        tenantSlug={tenant}
        servicos={diagnostico.servicos}
        icone={<Wallet />}
        texto="Aqui você vê cada real que entra e sai. Receita por dia, semana, mês. Comissão de cada profissional. Tudo automático — é só registrar atendimentos."
      />
      {/* Mesmo sem movimento: o número que importa e o caminho pras contas fixas. */}
      <div className="mt-6">
        <FinanceiroSobrou
          tenantSlug={tenant}
          rotuloPeriodo="este mês"
          mesAtual
          receita={0}
          comissoes={0}
          despesas={0}
          contasFixasAtivas={contasFixas}
        />
      </div>
      </>
    );
  }

  const temReceita = totalReceitas > 0;
  const financeiroDesbloqueado = unidade?.financeiroDesbloqueado ?? false;
  const welcomeState = diagnostico
    ? "liberado"
    : resolveFinanceiroWelcomeState(temReceita, financeiroDesbloqueado);
  const nicho = unidade?.nicho ?? account.nicho;

  if (tab === "relatorios") {
    const [welcomeProgress, profissionaisRelat] = await Promise.all([
      getRelatoriosWelcomeProgress(account.id),
      prisma.profissional.findMany({
        where: { ...scopeWhere, ativo: true },
        select: { id: true, nome: true },
        orderBy: { nome: "asc" },
      }),
    ]);

    return (
      <main>
        <section>
          <Relatorios
            tenantSlug={tenant}
            basePath={basePath}
            abas={<FinanceiroTabs basePath={basePath} tabAtiva="relatorios" />}
            hoje={toDateKeyBR(new Date())}
            profissionais={profissionaisRelat}
            negocioNome={unidade?.nome ?? account.nome}
            welcomeProgress={welcomeProgress}
            nicho={nicho}
            semWelcome={Boolean(diagnostico)}
          />
        </section>
      </main>
    );
  }

  return (
    <FinanceiroRouteShell
      welcomeState={welcomeState}
      tenantSlug={tenant}
      nicho={nicho}
      profissionais={profissionais.map((item) => ({
        value: item.id,
        label: item.nome,
      }))}
      basePath={basePath}
      tabAtiva={tab}
    />
  );
}
