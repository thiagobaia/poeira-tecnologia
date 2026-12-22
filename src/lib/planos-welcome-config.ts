import { PLATAFORMA_INSIGHTS_CONFIG } from "@/lib/plataforma-insights-config";

/**
 * Experiência de boas-vindas da tela de Planos.
 *
 * THRESHOLD = 1: a experiência só aparece com ZERO planos cadastrados.
 * Com 1 ou mais, exibe catálogo normal + Poeira Tecnologia Insights.
 */
export const PLANOS_WELCOME_THRESHOLD = 1;

/** Slots visuais de cards fantasma na experiência de boas-vindas. */
export const PLANOS_WELCOME_GHOST_SLOTS = PLANOS_WELCOME_THRESHOLD;

/** Thresholds do Poeira Tecnologia Insights — assinaturas e recorrência no período. */
export const PLANOS_INSIGHTS_CONFIG = {
  /** Assinaturas ativas mínimas para indicador de maturidade. */
  minAssinaturasHistorico: 5,

  /** Assinaturas ativas mínimas para análise inteligente. */
  minAssinaturasInteligente: 10,

  /** Assinaturas a vencer mínimas para destacar o plano mais afetado. */
  minAVencerInteligente: 3,
} as const;

export function shouldShowPlanosWelcome(planoCount: number): boolean {
  // Módulo abre direto; a lista vazia já tem o botão de cadastrar.
  void planoCount;
  return false;
}

export const PLANOS_INSIGHTS_PERIODO_DIAS = PLATAFORMA_INSIGHTS_CONFIG.periodoDias;
