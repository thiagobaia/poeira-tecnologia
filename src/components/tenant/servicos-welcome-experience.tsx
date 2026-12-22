import {
  ServicosWelcomeCards,
  type ServicoWelcomeItem,
} from "@/components/tenant/servicos-welcome-cards";
import { PetshopWelcomeShell } from "@/components/tenant/petshop-welcome-shell";
import { WelcomeJourneyTimeline } from "@/components/tenant/welcome-journey-timeline";
import type { NichoValue } from "@/lib/nicho";
import {
  getServicosWelcomeHeadline,
  getServicosWelcomeSubheadline,
} from "@/lib/servicos-welcome-copy";
import { copyWelcomePetshop } from "@/lib/petshop-modulos-copy";
import { copyInsightsDormantNicho } from "@/lib/petshop-insights-copy";
import { resolveTenantHref } from "@/lib/tenant-href";
import type { WelcomeJourneyProgress } from "@/lib/welcome-journey-config";
import {
  ArrowRight,
  Layers,
  Lock,
  PawPrint,
  Scissors,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type ServicosWelcomeExperienceProps = {
  basePath: string;
  nicho: NichoValue;
  servicos: ServicoWelcomeItem[];
  journeyProgress: WelcomeJourneyProgress;
};

type DormantInsight = {
  tipo: "eficiencia" | "reajuste" | "catalogo" | "combo";
  rotulo: string;
  titulo: string;
  descricao: string;
  icone: ReactNode;
};

const DORMANT_INSIGHTS: DormantInsight[] = [
  {
    tipo: "eficiencia",
    rotulo: "Retorno / hora",
    titulo: "Melhor retorno por hora",
    descricao:
      "Quando seus serviços começarem a ser usados, o sistema vai descobrir quais geram mais resultado por minuto.",
    icone: <Zap className="h-3.5 w-3.5" />,
  },
  {
    tipo: "reajuste",
    rotulo: "Reajuste",
    titulo: "Hora certa de reajustar preço",
    descricao:
      "O sistema cruza demanda, duração e valor para apontar serviços que merecem um novo preço — antes da margem escapar.",
    icone: <TrendingUp className="h-3.5 w-3.5" />,
  },
  {
    tipo: "catalogo",
    rotulo: "Catálogo",
    titulo: "Catálogo sempre alinhado",
    descricao:
      "Com o catálogo em uso, o sistema revela lacunas, serviços subutilizados e oportunidades de reorganizar sua oferta.",
    icone: <Scissors className="h-3.5 w-3.5" />,
  },
  {
    tipo: "combo",
    rotulo: "Combo",
    titulo: "Combos que já acontecem na prática",
    descricao:
      "Quando clientes combinam serviços na agenda, o sistema sugere pacotes que elevam ticket médio e fidelização.",
    icone: <Layers className="h-3.5 w-3.5" />,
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

export function ServicosWelcomeExperience({
  basePath,
  nicho,
  servicos,
  journeyProgress,
}: ServicosWelcomeExperienceProps) {
  const novoServicoHref = resolveTenantHref(basePath, "/catalogo/servicos/novo");

  if (nicho === "PETSHOP") {
    const copy = copyWelcomePetshop("servicos");
    return (
      <PetshopWelcomeShell
        eyebrow="Serviços"
        titulo={copy.titulo}
        subtitulo={copy.subtitulo}
        cta={copy.cta}
        href={novoServicoHref}
        icone={PawPrint}
        accentContext="servicos"
      />
    );
  }

  const servicoCount = servicos.length;
  const ctaLabel =
    servicoCount === 0
      ? "Criar meu primeiro serviço"
      : "Adicionar serviço ao catálogo";
  const insights = copyInsightsDormantNicho(DORMANT_INSIGHTS, nicho, "servicos");

  return (
    <div className="servicos-welcome" data-accent-context="servicos">
      <div className="servicos-welcome__atmosphere" aria-hidden>
        <div className="servicos-welcome__orb servicos-welcome__orb--a" />
        <div className="servicos-welcome__orb servicos-welcome__orb--b" />
        <div className="servicos-welcome__orb servicos-welcome__orb--c" />
        <div className="servicos-welcome__sheen" />
      </div>

      <div className="servicos-welcome__content">
        {/* BLOCO 1 — Hero de boas-vindas */}
        <header className="servicos-welcome__hero" data-reveal>
          <p className="servicos-welcome__eyebrow">Primeiro passo</p>
          <h1 className="servicos-welcome__headline font-display">
            {getServicosWelcomeHeadline(nicho)}
          </h1>
          <p className="servicos-welcome__subheadline">
            {getServicosWelcomeSubheadline(nicho)}
          </p>
        </header>

        <div className="servicos-welcome__cta-wrap" data-reveal data-reveal-delay="1">
          <Link href={novoServicoHref} className="servicos-welcome__cta">
            <span>{ctaLabel}</span>
            <ArrowRight className="servicos-welcome__cta-icon" aria-hidden />
          </Link>
        </div>

        {/* BLOCO 2 — Poeira Tecnologia Insights adormecidos */}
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
                  title="Insights despertam conforme seu catálogo ganha vida na agenda."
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
          titleId="servicos-welcome-journey-title"
          module="servicos"
          progress={journeyProgress}
          nicho={nicho}
        />

        {/* BLOCO 4 — Cards fantasma + reais */}
        <div data-reveal data-reveal-delay="4">
          <ServicosWelcomeCards basePath={basePath} servicos={servicos} />
        </div>
      </div>
    </div>
  );
}
