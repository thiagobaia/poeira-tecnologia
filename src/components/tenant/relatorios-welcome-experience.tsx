"use client";

import {
  RELATORIOS_UNLOCK_AREAS,
  resolveRelatoriosWelcomeJourney,
  type RelatoriosWelcomeProgress,
} from "@/lib/relatorios-welcome-config";
import { resolveTenantHrefFromBrowser } from "@/lib/tenant-href";
import { cn } from "@/lib/cn";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Lock,
  Scissors,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

type RelatoriosWelcomeExperienceProps = {
  negocioNome?: string | null;
  progress: RelatoriosWelcomeProgress;
  nicho?: string | null;
};

type CtaLink = {
  href: string;
  label: string;
  icon: ReactNode;
  hint: string;
};

function DormantUnlockCard({
  title,
  description,
  icon: Icon,
}: {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <article
      className="relatorios-welcome-unlock-card"
      data-dormant="true"
      role="listitem"
    >
      <div className="relatorios-welcome-unlock-card__icon-wrap" aria-hidden>
        <Icon className="relatorios-welcome-unlock-card__icon" />
        <Lock className="relatorios-welcome-unlock-card__lock" />
      </div>
      <div className="relatorios-welcome-unlock-card__body">
        <h3 className="relatorios-welcome-unlock-card__title">{title}</h3>
        <p className="relatorios-welcome-unlock-card__desc">{description}</p>
      </div>
      <span className="relatorios-welcome-unlock-card__shimmer" aria-hidden />
    </article>
  );
}

export function RelatoriosWelcomeExperience({
  negocioNome,
  progress,
  nicho,
}: RelatoriosWelcomeExperienceProps) {
  const unidadeLabel = negocioNome?.trim() || "sua unidade";
  const isPetshop = nicho === "PETSHOP";
  const journeySteps = resolveRelatoriosWelcomeJourney(progress, nicho);

  const ctas: CtaLink[] = [
    {
      href: resolveTenantHrefFromBrowser("/servicos/novo"),
      label: "Cadastrar serviço",
      icon: <Scissors className="h-4 w-4" aria-hidden />,
      hint: "Comece pelo catálogo",
    },
    {
      href: resolveTenantHrefFromBrowser("/profissionais/novo"),
      label: "Adicionar profissional",
      icon: <UserRound className="h-4 w-4" aria-hidden />,
      hint: "Quem executa na operação",
    },
    {
      href: resolveTenantHrefFromBrowser("/clientes/novo"),
      label: isPetshop ? "Cadastrar tutor" : "Cadastrar cliente",
      icon: <Users className="h-4 w-4" aria-hidden />,
      hint: "Monte sua base",
    },
    {
      href: resolveTenantHrefFromBrowser("/agenda"),
      label: "Abrir agenda",
      icon: <CalendarDays className="h-4 w-4" aria-hidden />,
      hint: "Registre os primeiros horários",
    },
  ];

  const heroLead = isPetshop
    ? "Quando a unidade começar a registrar serviços, profissionais, tutores e atendimentos, esta página vai revelar receita, desempenho, recorrência e oportunidades. Cada cadastro e cada atendimento ajudam o sistema a entender melhor sua operação — e transformam este espaço em um painel vivo sobre o desempenho do negócio."
    : "Quando a unidade começar a registrar serviços, profissionais, clientes e atendimentos, esta página vai revelar receita, desempenho, recorrência e oportunidades. Cada cadastro e cada atendimento ajudam o sistema a entender melhor sua operação — e transformam este espaço em um painel vivo sobre o desempenho do negócio.";

  return (
    <div className="relatorios-welcome" data-accent-context="financeiro">
      <section className="relatorios-welcome-hero" aria-labelledby="relatorios-welcome-titulo">
        <div className="relatorios-welcome-hero__inner">
          <p className="relatorios-welcome-hero__eyebrow" data-reveal>
            Seu centro de inteligência começa aqui
          </p>
          <h1
            id="relatorios-welcome-titulo"
            className="relatorios-welcome-hero__title font-display"
            data-reveal
            data-reveal-delay="1"
          >
            Bem-vindo aos relatórios da {unidadeLabel}.
          </h1>
          <p className="relatorios-welcome-hero__lead" data-reveal data-reveal-delay="2">
            Ainda estamos esperando os primeiros sinais da operação.
          </p>
          <p className="relatorios-welcome-hero__copy" data-reveal data-reveal-delay="3">
            {heroLead}
          </p>
        </div>
      </section>

      <section
        className="relatorios-welcome-unlock"
        aria-labelledby="relatorios-welcome-unlock-titulo"
        data-reveal
        data-reveal-delay="2"
      >
        <div className="relatorios-welcome-section-head">
          <p className="relatorios-welcome-section-head__eyebrow">
            Os relatórios ainda estão se preparando
          </p>
          <h2
            id="relatorios-welcome-unlock-titulo"
            className="relatorios-welcome-section-head__title font-display"
          >
            O que será desbloqueado conforme a operação ganhar ritmo
          </h2>
          <p className="relatorios-welcome-section-head__subtitle">
            Cada área abaixo aguarda os primeiros movimentos da unidade para sair do
            modo adormecido e revelar leituras úteis sobre o negócio.
          </p>
        </div>

        <div className="relatorios-welcome-unlock__grid" role="list">
          {RELATORIOS_UNLOCK_AREAS.map((area) => (
            <DormantUnlockCard
              key={area.id}
              title={area.title}
              description={area.description}
              icon={area.icon}
            />
          ))}
        </div>
      </section>

      <section
        className="relatorios-welcome-journey"
        aria-labelledby="relatorios-welcome-journey-titulo"
        data-reveal
        data-reveal-delay="3"
      >
        <div className="relatorios-welcome-section-head">
          <h2
            id="relatorios-welcome-journey-titulo"
            className="relatorios-welcome-section-head__title font-display"
          >
            Da operação ao painel inteligente
          </h2>
          <p className="relatorios-welcome-section-head__subtitle">
            Não é uma lista de tarefas — é a trilha natural de como uma unidade passa
            a gerar relatórios que valem a pena abrir.
          </p>
        </div>

        <ol className="relatorios-welcome-journey__track">
          {journeySteps.map((step, index) => {
            const Icon = step.icon;
            const state = step.isCompleted
              ? "completed"
              : step.isActive
                ? "active"
                : "dormant";

            return (
              <li
                key={step.id}
                className="relatorios-welcome-journey__step"
                data-state={state}
                style={{ "--step-index": index } as CSSProperties}
              >
                <div className="relatorios-welcome-journey__node" aria-hidden>
                  {step.isCompleted ? (
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </div>
                <div className="relatorios-welcome-journey__content">
                  <p className="relatorios-welcome-journey__label">{step.label}</p>
                  <p className="relatorios-welcome-journey__desc">{step.description}</p>
                </div>
                {index < journeySteps.length - 1 ? (
                  <span className="relatorios-welcome-journey__connector" aria-hidden />
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>

      <section
        className="relatorios-welcome-cta"
        aria-labelledby="relatorios-welcome-cta-titulo"
        data-reveal
        data-reveal-delay="4"
      >
        <div className="relatorios-welcome-cta__inner">
          <div className="relatorios-welcome-cta__copy">
            <h2
              id="relatorios-welcome-cta-titulo"
              className="relatorios-welcome-cta__title font-display"
            >
              Movimente a unidade e veja este painel ganhar vida
            </h2>
            <p className="relatorios-welcome-cta__subtitle">
              Comece pelo que fizer mais sentido agora. Cada passo aproxima você de
              relatórios que mostram, com clareza, o que está acontecendo no negócio.
            </p>
          </div>

          <div className="relatorios-welcome-cta__actions">
            {ctas.map((cta) => (
              <Link
                key={cta.href}
                href={cta.href}
                className="relatorios-welcome-cta__link"
              >
                <span className="relatorios-welcome-cta__link-icon">{cta.icon}</span>
                <span className="relatorios-welcome-cta__link-body">
                  <span className="relatorios-welcome-cta__link-label">{cta.label}</span>
                  <span className="relatorios-welcome-cta__link-hint">{cta.hint}</span>
                </span>
                <ArrowRight
                  className={cn(
                    "relatorios-welcome-cta__link-arrow",
                    "h-4 w-4 shrink-0",
                  )}
                  aria-hidden
                />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
