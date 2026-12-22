import type { ReactNode } from "react";
import { EsteticaInsightsPanel } from "@/components/tenant/estetica-insights-panel";
import { EsteticaWelcomePanel } from "@/components/tenant/estetica-welcome-panel";
import { PainelAcoesRapidas } from "@/components/tenant/painel-acoes-rapidas";
import { PainelAgendamentosHoje } from "@/components/tenant/painel-agendamentos-hoje";
import { PainelAlertasSection } from "@/components/tenant/painel-alertas";
import { PainelEspelho } from "@/components/tenant/painel-espelho";
import { PainelHero } from "@/components/tenant/painel-hero";
import { PainelKpiGrid } from "@/components/tenant/painel-kpi-grid";
import { PainelSecaoTitulo } from "@/components/tenant/painel-kpi-card";
import { PainelOnboardingGuiado } from "@/components/tenant/painel-onboarding-guiado";
import { PainelProjecaoDiagnostico } from "@/components/tenant/painel-projecao-diagnostico";
import { PainelTour } from "@/components/tenant/painel-tour";
import { PainelWelcomeGate } from "@/components/tenant/painel-welcome-gate";
import type { RespostasDiagnostico } from "@/lib/diagnostico-barbearia";
import { computeEsteticaInsights } from "@/lib/estetica-insights";
import {
  shouldShowEsteticaWelcome,
  type EsteticaWelcomeStep,
} from "@/lib/estetica-welcome-config";
import { isNichoEstetica } from "@/lib/nicho";
import type { PainelClima } from "@/lib/painel-clima";
import type { PainelDashboardData } from "@/lib/painel-data";
import type { PainelEspelhoData } from "@/lib/painel-espelho";
import type { PainelOnboardingGuiado as Guiado } from "@/lib/painel-onboarding-guiado";
import type { PainelTourPasso } from "@/lib/painel-tour";
import { vocabDe } from "@/lib/nicho-vocabulario";
import type { WhatsAppTemplatesConfig } from "@/lib/whatsapp-templates";

type PainelDashboardProps = {
  basePath: string;
  tenantSlug: string;
  accountNome: string;
  quote: string;
  data: PainelDashboardData;
  espelho: PainelEspelhoData;
  clima: PainelClima;
  whatsappTemplates: WhatsAppTemplatesConfig;
  nicho?: string | null;
  subSegmento?: string | null;
  esteticaWelcomeSteps?: EsteticaWelcomeStep[];
  /** Onboarding guiado (nichos sem a jornada específica de estética). */
  onboardingGuiado?: Guiado;
  /** Tour de primeira vez — só vem quando a unidade ainda não o viu. */
  tour?: { unidadeId: string; passos: PainelTourPasso[] };
  /** Conta criada pelo diagnóstico da landing: mostra a projeção. */
  diagnostico?: RespostasDiagnostico | null;
  /** Card "falta pouco" (configuração rápida), logo abaixo da saudação. */
  configuracao?: ReactNode;
  /** Coluna da direita (ex.: "Seu site está no ar"). */
  lateral?: ReactNode;
};

export function PainelDashboard({
  basePath,
  tenantSlug,
  accountNome,
  quote,
  data,
  espelho,
  clima,
  nicho,
  subSegmento,
  esteticaWelcomeSteps,
  onboardingGuiado,
  tour,
  diagnostico,
  configuracao,
  lateral,
}: PainelDashboardProps) {
  const insightsEstetica =
    isNichoEstetica(nicho) && data.estetica
      ? computeEsteticaInsights(data.estetica, subSegmento)
      : null;
  const welcomeAtivo = Boolean(
    esteticaWelcomeSteps && shouldShowEsteticaWelcome(esteticaWelcomeSteps),
  );

  const kpis = (
    <PainelKpiGrid data={data} nicho={nicho} subSegmento={subSegmento} />
  );

  const vocab = vocabDe(nicho, subSegmento);

  // Ordem: o dia (agora) → o espelho (o que os números dizem) → o que pede
  // atenção → a fila de hoje → atalhos. O painel é pra ver; ações ficam no fim.
  const dashboardCompleta = (
    <>
      <div data-tour="resumo">{kpis}</div>
      {insightsEstetica ? (
        <EsteticaInsightsPanel basePath={basePath} data={insightsEstetica} />
      ) : null}
      <PainelEspelho basePath={basePath} data={espelho} vocab={vocab} />
      <PainelAlertasSection
        basePath={basePath}
        alertas={data.alertas}
        inteligentes={espelho.alertas}
        nicho={nicho}
        subSegmento={subSegmento}
      />
      <section aria-labelledby="painel-fila-titulo" className="space-y-4">
        <PainelSecaoTitulo
          id="painel-fila-titulo"
          eyebrow="Agenda"
          titulo="Atendimentos de hoje"
        />
        <PainelAgendamentosHoje
          basePath={basePath}
          agendamentos={data.agendamentosPendentes}
          totalPendentes={data.totalAgendamentosPendentes}
          compareceuHoje={data.hoje.compareceu}
          temAgendamentosHoje={data.hoje.total > 0}
          isFimDeSemana={data.isFimDeSemana}
          nicho={nicho}
          subSegmento={subSegmento}
        />
      </section>
      <PainelAcoesRapidas
        basePath={basePath}
        nicho={nicho}
        subSegmento={subSegmento}
      />
    </>
  );

  return (
    <main
      className={
        lateral
          ? "painel-page grid gap-6 text-base lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:items-start"
          : "painel-page text-base"
      }
    >
      {tour ? (
        <PainelTour
          tenantSlug={tenantSlug}
          unidadeId={tour.unidadeId}
          passos={tour.passos}
        />
      ) : null}
      <section className="min-w-0">
        <div className="space-y-10">
          <PainelHero
            accountNome={accountNome}
            quote={quote}
            clima={clima}
            nicho={nicho}
          />

          {configuracao}

          {diagnostico ? (
            <PainelProjecaoDiagnostico respostas={diagnostico} />
          ) : null}

          {/* Enquanto a configuração está pendente, o foco é só ela: nada de
              KPIs zerados nem espelho trancado ao lado do checklist. */}
          {onboardingGuiado?.pendente ? (
            <PainelOnboardingGuiado
              tenantSlug={tenantSlug}
              guiado={onboardingGuiado}
              negocioPossessivo={vocab.negocioPossessivo}
            >
              {dashboardCompleta}
            </PainelOnboardingGuiado>
          ) : welcomeAtivo && esteticaWelcomeSteps ? (
            <PainelWelcomeGate
              tenantSlug={tenantSlug}
              welcome={
                <EsteticaWelcomePanel
                  steps={esteticaWelcomeSteps}
                  nicho={nicho}
                  subSegmento={subSegmento}
                />
              }
              completo={dashboardCompleta}
            />
          ) : (
            dashboardCompleta
          )}
        </div>
      </section>
      {lateral ? <div className="min-w-0 space-y-6">{lateral}</div> : null}
    </main>
  );
}
