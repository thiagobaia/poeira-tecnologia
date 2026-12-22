import { PLATAFORMA_INSIGHTS_CONFIG } from "@/lib/plataforma-insights-config";

/**
 * Experiência de boas-vindas da tela de Profissionais.
 *
 * THRESHOLD = 1: a experiência só aparece com ZERO profissionais cadastrados.
 * Com 1 ou mais, exibe listagem normal + Poeira Tecnologia Insights.
 */
export const PROFISSIONAIS_WELCOME_THRESHOLD = 1;

/** Slots visuais de cards fantasma na experiência de boas-vindas. */
export const PROFISSIONAIS_WELCOME_GHOST_SLOTS = PROFISSIONAIS_WELCOME_THRESHOLD;

/** Thresholds do Poeira Tecnologia Insights — equipe e desempenho no período. */
export const PROFISSIONAIS_INSIGHTS_CONFIG = {
  /** Profissionais ativos mínimos para exibir distribuição de carga. */
  minProfissionaisAtivosCarga: 4,

  /** Comparecimentos mínimos no histórico do período (indicador de maturidade). */
  minAtendimentosHistorico: PLATAFORMA_INSIGHTS_CONFIG.minAgendamentosHistorico,

  /** Atendimentos mínimos no período para análise inteligente de carga. */
  minAtendimentosCargaInteligente: 30,

  /** Coeficiente de variação máximo para considerar carga equilibrada. */
  maxCoefVariacaoEquilibrado: 0.35,

  /** Participação mínima (%) de um profissional para sinalizar concentração. */
  minParticipacaoConcentrada: 45,
} as const;

export function shouldShowProfissionaisWelcome(profissionalCount: number): boolean {
  // Módulo abre direto; a lista vazia já tem o botão de cadastrar.
  void profissionalCount;
  return false;
}
