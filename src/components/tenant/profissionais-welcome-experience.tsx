"use client";

import {
  ProfissionaisWelcomeCards,
  type ProfissionalWelcomeItem,
} from "@/components/tenant/profissionais-welcome-cards";
import { PetshopWelcomeShell } from "@/components/tenant/petshop-welcome-shell";
import { WelcomeJourneyTimeline } from "@/components/tenant/welcome-journey-timeline";
import type { NichoValue } from "@/lib/nicho";
import {
  getProfissionaisWelcomeHeadline,
  getProfissionaisWelcomeSubheadline,
} from "@/lib/profissionais-welcome-copy";
import { copyWelcomePetshop, usarCopyPetshop } from "@/lib/petshop-modulos-copy";
import { copyInsightsDormantNicho } from "@/lib/petshop-insights-copy";
import { resolveTenantHref } from "@/lib/tenant-href";
import type { WelcomeJourneyProgress } from "@/lib/welcome-journey-config";
import {
  ArrowRight,
  Coins,
  Lock,
  PieChart,
  Sparkles,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, type ReactNode } from "react";

type ProfissionaisWelcomeExperienceProps = {
  basePath: string;
  nicho: NichoValue;
  profissionais: ProfissionalWelcomeItem[];
  journeyProgress: WelcomeJourneyProgress;
};

type DormantInsight = {
  tipo: "receita" | "comissao" | "ticket" | "carga";
  rotulo: string;
  titulo: string;
  descricao: string;
  icone: ReactNode;
};

const DORMANT_INSIGHTS: DormantInsight[] = [
  {
    tipo: "receita",
    rotulo: "Maior receita",
    titulo: "Quem mais faturou",
    descricao:
      "Com comparecimentos na agenda, o sistema revela qual profissional lidera o faturamento da equipe no período.",
    icone: <TrendingUp className="h-3.5 w-3.5" />,
  },
  {
    tipo: "comissao",
    rotulo: "Comissão a pagar",
    titulo: "Quanto repassar à equipe",
    descricao:
      "O sistema soma as comissões de todos os profissionais — sem planilha, sem chute na hora de fechar o caixa.",
    icone: <Coins className="h-3.5 w-3.5" />,
  },
  {
    tipo: "ticket",
    rotulo: "Ticket médio",
    titulo: "Valor médio por atendimento",
    descricao:
      "Receita total da equipe dividida pelos comparecimentos — o termômetro de produtividade coletiva.",
    icone: <Wallet className="h-3.5 w-3.5" />,
  },
  {
    tipo: "carga",
    rotulo: "Distribuição",
    titulo: "Carga equilibrada ou concentrada",
    descricao:
      "Com equipe maior, o sistema mede se os atendimentos estão bem distribuídos ou se alguém concentra a demanda.",
    icone: <PieChart className="h-3.5 w-3.5" />,
  },
];

function DormantInsightCell({ insight }: { insight: DormantInsight }) {
  return (
    <div
      className="plataforma-insights-cell servicos-welcome-insight-cell"
      data-insight-type={insight.tipo}
      data-insight-ready="false"
      data-insight-modo="deterministico"
      role="listitem"
    >
      <span className="plataforma-insights-cell__icon servicos-welcome-insight-cell__icon-wrap" aria-hidden>
        {insight.icone}
        <Lock className="servicos-welcome-insight-cell__lock-badge" aria-hidden />
      </span>
      <span className="plataforma-insights-cell__body">
        <span className="plataforma-insights-cell__rotulo">{insight.rotulo}</span>
        <span className="plataforma-insights-cell__headline servicos-welcome-insight-cell__titulo">
          {insight.titulo}
        </span>
        <span className="plataforma-insights-cell__contexto">{insight.descricao}</span>
      </span>
    </div>
  );
}

export function ProfissionaisWelcomeExperience({
  basePath,
  nicho,
  profissionais,
  journeyProgress,
}: ProfissionaisWelcomeExperienceProps) {
  const router = useRouter();
  const novoProfissionalHref = resolveTenantHref(basePath, "/profissionais/novo");

  const handleCadastrar = useCallback(() => {
    router.push(novoProfissionalHref);
  }, [router, novoProfissionalHref]);

  if (nicho === "PETSHOP") {
    const copy = copyWelcomePetshop("profissionais");
    return (
      <PetshopWelcomeShell
        eyebrow="Profissionais"
        titulo={copy.titulo}
        subtitulo={copy.subtitulo}
        cta={copy.cta}
        href={novoProfissionalHref}
        icone={UserRound}
        accentContext="agenda"
      />
    );
  }

  const ctaLabel = usarCopyPetshop(nicho)
    ? copyWelcomePetshop("profissionais").cta
    : "Cadastrar meu primeiro profissional";
  const insights = copyInsightsDormantNicho(
    DORMANT_INSIGHTS,
    nicho,
    "profissionais",
  );

  return (
    <div className="servicos-welcome profissionais-welcome" data-accent-context="agenda">
      <div className="servicos-welcome__atmosphere" aria-hidden>
        <div className="servicos-welcome__orb servicos-welcome__orb--a" />
        <div className="servicos-welcome__orb servicos-welcome__orb--b" />
        <div className="servicos-welcome__orb servicos-welcome__orb--c" />
        <div className="servicos-welcome__sheen" />
      </div>

      <div className="servicos-welcome__content">
        <header className="servicos-welcome__hero" data-reveal>
          <p className="servicos-welcome__eyebrow">Primeiro passo</p>
          <h1 className="servicos-welcome__headline font-display">
            {getProfissionaisWelcomeHeadline(nicho)}
          </h1>
          <p className="servicos-welcome__subheadline">
            {getProfissionaisWelcomeSubheadline(nicho)}
          </p>
        </header>

        <div className="servicos-welcome__cta-wrap" data-reveal data-reveal-delay="1">
          <button
            type="button"
            className="servicos-welcome__cta servicos-welcome__cta--operacional"
            onClick={handleCadastrar}
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="servicos-welcome__cta-icon" aria-hidden />
          </button>
        </div>

        <section
          className="servicos-welcome__insights"
          aria-label="Insights — potencial adormecido"
          data-reveal
          data-reveal-delay="2"
        >
          <div className="plataforma-insights plataforma-insights--strip servicos-welcome__insights-panel">
            <div className="plataforma-insights-strip__sheen" aria-hidden />
            <div className="plataforma-insights-strip__inner servicos-welcome__insights-inner">
              <div className="plataforma-insights-strip__brand">
                <span className="plataforma-insights-strip__sigil" aria-hidden>
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <div className="plataforma-insights-strip__brand-copy">
                  <span className="plataforma-insights-strip__eyebrow">
                    Insights
                  </span>
                  <span className="plataforma-insights-strip__periodo">
                    Adormecido
                  </span>
                </div>
                <span
                  className="plataforma-insights-strip__pulse servicos-welcome__insights-pulse"
                  title="Insights despertam conforme profissionais entram na equipe e atendem na agenda."
                />
              </div>

              <div
                className="plataforma-insights-strip__rail servicos-welcome__insights-rail"
                role="list"
              >
                {insights.map((insight) => (
                  <DormantInsightCell key={insight.tipo} insight={insight} />
                ))}
              </div>
            </div>
          </div>
        </section>

        <WelcomeJourneyTimeline
          titleId="profissionais-welcome-journey-title"
          module="profissionais"
          progress={journeyProgress}
          nicho={nicho}
        />

        <div data-reveal data-reveal-delay="4">
          <ProfissionaisWelcomeCards basePath={basePath} profissionais={profissionais} />
        </div>
      </div>
    </div>
  );
}
