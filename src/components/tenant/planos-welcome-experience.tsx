"use client";

import type { NichoValue } from "@/lib/nicho";
import { copyInsightsDormantNicho } from "@/lib/petshop-insights-copy";
import {
  ArrowRight,
  CalendarClock,
  Lock,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";

type PlanosWelcomeExperienceProps = {
  nicho: NichoValue;
  onCadastrar: () => void;
};

type DormantInsight = {
  tipo: "mais-assinado" | "mrr" | "a-vencer";
  rotulo: string;
  titulo: string;
  descricao: string;
  icone: ReactNode;
};

const HEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA: "Recorrência começa com o primeiro plano de assinatura",
  ACADEMIA: "Planos mensais e pacotes começam pelo cadastro",
  PETSHOP: "Pacotes de banho fidelizam seus tutores",
  ESTETICA: "Pacotes e planos de tratamento começam aqui",
};

const SUBHEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA:
    "Cadastre planos com serviços inclusos — o sistema acompanha assinantes, MRR e vencimentos sem planilha.",
  ACADEMIA:
    "Cadastre planos mensais e pacotes — o sistema acompanha assinantes, MRR e vencimentos sem planilha.",
  PETSHOP:
    "Crie pacotes com sessões incluídas — o sistema desconta automaticamente a cada uso.",
  ESTETICA:
    "Cadastre pacotes e planos de tratamento — o sistema acompanha assinantes, MRR e vencimentos sem planilha.",
};

const DORMANT_INSIGHTS: DormantInsight[] = [
  {
    tipo: "mais-assinado",
    rotulo: "Plano mais assinado",
    titulo: "Qual plano lidera",
    descricao:
      "Com assinaturas ativas, o sistema revela o plano com mais clientes vinculados.",
    icone: <TrendingUp className="h-3.5 w-3.5" />,
  },
  {
    tipo: "mrr",
    rotulo: "Receita recorrente",
    titulo: "Quanto entra por mês",
    descricao:
      "O sistema soma o preço dos planos das assinaturas ativas — sua receita recorrente mensal.",
    icone: <Wallet className="h-3.5 w-3.5" />,
  },
  {
    tipo: "a-vencer",
    rotulo: "Assinaturas a vencer",
    titulo: "Quem renovar em breve",
    descricao:
      "O sistema monitora vencimentos próximos e sinaliza assinaturas que precisam de atenção.",
    icone: <CalendarClock className="h-3.5 w-3.5" />,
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

export function PlanosWelcomeExperience({
  nicho,
  onCadastrar,
}: PlanosWelcomeExperienceProps) {
  const insights = copyInsightsDormantNicho(DORMANT_INSIGHTS, nicho, "planos");
  const ctaLabel =
    nicho === "PETSHOP"
      ? "Criar meu primeiro pacote"
      : "Cadastrar meu primeiro plano";
  const pulseTitle =
    nicho === "PETSHOP"
      ? "Insights despertam conforme pacotes entram no sistema."
      : "Insights despertam conforme planos e assinaturas entram no sistema.";
  return (
    <div className="servicos-welcome planos-welcome" data-accent-context="planos">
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
            {HEADLINE_BY_NICHO[nicho]}
          </h1>
          <p className="servicos-welcome__subheadline">
            {SUBHEADLINE_BY_NICHO[nicho]}
          </p>
        </header>

        <div className="servicos-welcome__cta-wrap" data-reveal data-reveal-delay="1">
          <button type="button" className="servicos-welcome__cta" onClick={onCadastrar}>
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
      </div>
    </div>
  );
}
