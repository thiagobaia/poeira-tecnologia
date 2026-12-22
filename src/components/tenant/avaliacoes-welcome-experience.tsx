import {
  AvaliacoesWelcomeCards,
  type AvaliacaoWelcomeItem,
} from "@/components/tenant/avaliacoes-welcome-cards";
import { PetshopWelcomeShell } from "@/components/tenant/petshop-welcome-shell";
import { WelcomeJourneyTimeline } from "@/components/tenant/welcome-journey-timeline";
import type { NichoValue } from "@/lib/nicho";
import {
  getAvaliacoesWelcomeHeadline,
  getAvaliacoesWelcomeSubheadline,
} from "@/lib/avaliacoes-welcome-copy";
import { copyWelcomePetshop } from "@/lib/petshop-modulos-copy";
import { copyInsightsDormantNicho } from "@/lib/petshop-insights-copy";
import { resolveTenantHref } from "@/lib/tenant-href";
import type { WelcomeJourneyProgress } from "@/lib/welcome-journey-config";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Lock,
  MessageCircleOff,
  Sparkles,
  Star,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type AvaliacoesWelcomeExperienceProps = {
  basePath: string;
  nicho: NichoValue;
  avaliacoes: AvaliacaoWelcomeItem[];
  journeyProgress: WelcomeJourneyProgress;
};

type DormantInsight = {
  tipo: "media" | "distribuicao" | "sem-resposta" | "atencao";
  rotulo: string;
  titulo: string;
  descricao: string;
  icone: ReactNode;
};

const DORMANT_INSIGHTS: DormantInsight[] = [
  {
    tipo: "media",
    rotulo: "Nota média",
    titulo: "Sua nota em tempo real",
    descricao:
      "Com avaliações cadastradas, o sistema calcula a média geral e acompanha a evolução da satisfação dos clientes.",
    icone: <Star className="h-3.5 w-3.5" />,
  },
  {
    tipo: "distribuicao",
    rotulo: "Distribuição",
    titulo: "Quantas de cada estrela",
    descricao:
      "O sistema mostra quantas avaliações você recebeu em cada faixa — de 5 a 1 estrela — para enxergar padrões.",
    icone: <BarChart3 className="h-3.5 w-3.5" />,
  },
  {
    tipo: "sem-resposta",
    rotulo: "Sem resposta",
    titulo: "Pendentes de resposta pública",
    descricao:
      "Avaliações visíveis na página pública sem resposta do dono aparecem aqui — quem visita percebe o silêncio.",
    icone: <MessageCircleOff className="h-3.5 w-3.5" />,
  },
  {
    tipo: "atencao",
    rotulo: "Atenção",
    titulo: "Nota baixa sem resposta",
    descricao:
      "A avaliação mais recente com nota ≤3 ainda sem resposta ganha destaque — responder publicamente protege a reputação.",
    icone: <AlertTriangle className="h-3.5 w-3.5" />,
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

export function AvaliacoesWelcomeExperience({
  basePath,
  nicho,
  avaliacoes,
  journeyProgress,
}: AvaliacoesWelcomeExperienceProps) {
  const novaAvaliacaoHref = resolveTenantHref(basePath, "/avaliacoes/novo");

  if (nicho === "PETSHOP") {
    const copy = copyWelcomePetshop("avaliacoes");
    return (
      <PetshopWelcomeShell
        eyebrow="Avaliações"
        titulo={copy.titulo}
        subtitulo={copy.subtitulo}
        cta={copy.cta}
        href={novaAvaliacaoHref}
        icone={Star}
        accentContext="avaliacoes"
      />
    );
  }

  const ctaLabel = "Cadastrar minha primeira avaliação";
  const insights = copyInsightsDormantNicho(
    DORMANT_INSIGHTS,
    nicho,
    "avaliacoes",
  );

  return (
    <div className="servicos-welcome avaliacoes-welcome" data-accent-context="avaliacoes">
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
            {getAvaliacoesWelcomeHeadline(nicho)}
          </h1>
          <p className="servicos-welcome__subheadline">
            {getAvaliacoesWelcomeSubheadline(nicho)}
          </p>
        </header>

        <div className="servicos-welcome__cta-wrap" data-reveal data-reveal-delay="1">
          <Link href={novaAvaliacaoHref} className="servicos-welcome__cta">
            <span>{ctaLabel}</span>
            <ArrowRight className="servicos-welcome__cta-icon" aria-hidden />
          </Link>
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
                  title="Insights despertam conforme avaliações entram na sua vitrine pública."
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
          titleId="avaliacoes-welcome-journey-title"
          module="avaliacoes"
          progress={journeyProgress}
          nicho={nicho}
        />

        <div data-reveal data-reveal-delay="4">
          <AvaliacoesWelcomeCards basePath={basePath} avaliacoes={avaliacoes} />
        </div>
      </div>
    </div>
  );
}
