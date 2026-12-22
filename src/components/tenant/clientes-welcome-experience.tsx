import {
  ClientesWelcomeCards,
  type ClienteWelcomeItem,
} from "@/components/tenant/clientes-welcome-cards";
import { PetshopWelcomeShell } from "@/components/tenant/petshop-welcome-shell";
import { WelcomeJourneyTimeline } from "@/components/tenant/welcome-journey-timeline";
import type { NichoValue } from "@/lib/nicho";
import { isNichoEstetica } from "@/lib/nicho";
import {
  getClientesWelcomeHeadline,
  getClientesWelcomeSubheadline,
} from "@/lib/clientes-welcome-copy";
import { copyWelcomePetshop, usarCopyPetshop } from "@/lib/petshop-modulos-copy";
import { copyInsightsDormantNicho } from "@/lib/petshop-insights-copy";
import { resolveTenantHref } from "@/lib/tenant-href";
import type { WelcomeJourneyProgress } from "@/lib/welcome-journey-config";
import {
  ArrowRight,
  Heart,
  Lock,
  Repeat,
  Sparkles,
  UserPlus,
  UserX,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type ClientesWelcomeExperienceProps = {
  basePath: string;
  nicho: NichoValue;
  clientes: ClienteWelcomeItem[];
  journeyProgress: WelcomeJourneyProgress;
};

type DormantInsight = {
  tipo: "fidelidade" | "risco" | "ticket" | "recorrencia";
  rotulo: string;
  titulo: string;
  descricao: string;
  icone: ReactNode;
};

const DORMANT_INSIGHTS: DormantInsight[] = [
  {
    tipo: "fidelidade",
    rotulo: "Mais fiel",
    titulo: "Quem mais volta",
    descricao:
      "Com clientes cadastrados e comparecimentos na agenda, o sistema revela quem mantém a frequência e merece atenção especial.",
    icone: <Heart className="h-3.5 w-3.5" />,
  },
  {
    tipo: "risco",
    rotulo: "Em risco",
    titulo: "Quem está sumindo",
    descricao:
      "O sistema cruza última visita e padrão de retorno para sinalizar clientes em risco de abandono — antes que virem ex-clientes.",
    icone: <UserX className="h-3.5 w-3.5" />,
  },
  {
    tipo: "ticket",
    rotulo: "Ticket médio",
    titulo: "Quanto cada cliente vale",
    descricao:
      "Quando a base cresce, o sistema calcula ticket médio por cliente e aponta oportunidades de elevar o valor de cada visita.",
    icone: <Wallet className="h-3.5 w-3.5" />,
  },
  {
    tipo: "recorrencia",
    rotulo: "Recorrência",
    titulo: "Novos vs. recorrentes",
    descricao:
      "Com histórico suficiente, o sistema separa quem está chegando agora de quem já faz parte da rotina — e o que isso significa.",
    icone: <Repeat className="h-3.5 w-3.5" />,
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

export function ClientesWelcomeExperience({
  basePath,
  nicho,
  clientes,
  journeyProgress,
}: ClientesWelcomeExperienceProps) {
  const novoClienteHref = resolveTenantHref(basePath, "/clientes/novo");

  if (nicho === "PETSHOP") {
    const copy = copyWelcomePetshop("tutores");
    return (
      <PetshopWelcomeShell
        eyebrow="Tutores"
        titulo={copy.titulo}
        subtitulo={copy.subtitulo}
        cta={copy.cta}
        href={novoClienteHref}
        icone={UserPlus}
        accentContext="clientes"
      />
    );
  }

  const clienteCount = clientes.length;
  const ctaLabel = usarCopyPetshop(nicho)
    ? copyWelcomePetshop("tutores").cta
    : clienteCount === 0
      ? isNichoEstetica(nicho)
        ? "Cadastrar minha primeira cliente"
        : "Cadastrar meu primeiro cliente"
      : "Adicionar cliente ao cadastro";
  const insights = copyInsightsDormantNicho(DORMANT_INSIGHTS, nicho, "tutores");
  const pulseTitle =
    "Insights despertam conforme sua base de clientes cresce na agenda.";

  return (
    <div className="servicos-welcome clientes-welcome" data-accent-context="clientes">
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
            {getClientesWelcomeHeadline(nicho)}
          </h1>
          <p className="servicos-welcome__subheadline">
            {getClientesWelcomeSubheadline(nicho)}
          </p>
        </header>

        <div className="servicos-welcome__cta-wrap" data-reveal data-reveal-delay="1">
          <Link href={novoClienteHref} className="servicos-welcome__cta">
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
                  title={pulseTitle}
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
          titleId="clientes-welcome-journey-title"
          module="clientes"
          progress={journeyProgress}
          nicho={nicho}
        />

        {/* BLOCO 4 — Cards fantasma + reais */}
        <div data-reveal data-reveal-delay="4">
          <ClientesWelcomeCards basePath={basePath} clientes={clientes} />
        </div>
      </div>
    </div>
  );
}
