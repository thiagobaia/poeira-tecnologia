"use client";

import type { NichoValue } from "@/lib/nicho";
import { copyInsightsDormantNicho } from "@/lib/petshop-insights-copy";
import {
  AlertTriangle,
  ArrowRight,
  Lock,
  Percent,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";

type ProdutosWelcomeExperienceProps = {
  nicho: NichoValue;
  onCadastrar: () => void;
};

type DormantInsight = {
  tipo: "vendido" | "margem" | "estoque" | "receita";
  rotulo: string;
  titulo: string;
  descricao: string;
  icone: ReactNode;
};

const HEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA: "Seu catálogo de produtos começa com o primeiro item na prateleira",
  ACADEMIA: "Suplementos, acessórios e itens extras entram pelo catálogo",
  PETSHOP: "Cada produto vendido é receita extra pro seu petshop",
  ESTETICA: "Produtos de home care e revenda começam no catálogo",
};

const SUBHEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA:
    "Cadastre pomadas, kits e itens de revenda — o sistema acompanha vendas, margem e estoque sem planilha.",
  ACADEMIA:
    "Cadastre suplementos e acessórios — o sistema acompanha vendas, margem e estoque sem planilha.",
  PETSHOP:
    "Cadastre seus produtos com preço e estoque — o sistema registra a venda e alimenta o financeiro.",
  ESTETICA:
    "Cadastre produtos de home care e revenda — o sistema acompanha vendas, margem e estoque sem planilha.",
};

const DORMANT_INSIGHTS: DormantInsight[] = [
  {
    tipo: "vendido",
    rotulo: "Mais vendido",
    titulo: "Quem lidera em unidades",
    descricao:
      "Com vendas registradas, o sistema revela o produto campeão em volume no período.",
    icone: <TrendingUp className="h-3.5 w-3.5" />,
  },
  {
    tipo: "margem",
    rotulo: "Maior margem",
    titulo: "Onde o lucro é maior",
    descricao:
      "Com preço de custo cadastrado, o sistema aponta o produto com melhor margem percentual.",
    icone: <Percent className="h-3.5 w-3.5" />,
  },
  {
    tipo: "estoque",
    rotulo: "Estoque crítico",
    titulo: "Quem precisa repor",
    descricao:
      "O sistema monitora produtos no mínimo ou abaixo e sinaliza reposição antes da ruptura.",
    icone: <AlertTriangle className="h-3.5 w-3.5" />,
  },
  {
    tipo: "receita",
    rotulo: "Receita de produtos",
    titulo: "Quanto os produtos faturam",
    descricao:
      "Com vendas no período, o sistema soma a receita gerada pelo catálogo de produtos.",
    icone: <Wallet className="h-3.5 w-3.5" />,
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

export function ProdutosWelcomeExperience({
  nicho,
  onCadastrar,
}: ProdutosWelcomeExperienceProps) {
  const insights = copyInsightsDormantNicho(
    DORMANT_INSIGHTS,
    nicho,
    "produtos",
  );
  return (
    <div className="servicos-welcome produtos-welcome" data-accent-context="produtos">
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
            <span>Cadastrar meu primeiro produto</span>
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
                  title="Insights despertam conforme produtos entram no catálogo e vendas são registradas."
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
