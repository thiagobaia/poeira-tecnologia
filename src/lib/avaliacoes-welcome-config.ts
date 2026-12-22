/**
 * Experiência de boas-vindas da tela de Avaliações.
 *
 * THRESHOLD = 1: a experiência só aparece com ZERO avaliações cadastradas.
 * Com 1 ou mais, exibe listagem normal + Poeira Tecnologia Insights.
 */
export const AVALIACOES_WELCOME_THRESHOLD = 1;

/** Slots visuais de cards fantasma na experiência de boas-vindas. */
export const AVALIACOES_WELCOME_GHOST_SLOTS = AVALIACOES_WELCOME_THRESHOLD;

export function shouldShowAvaliacoesWelcome(avaliacaoCount: number): boolean {
  // Módulo abre direto; a lista vazia já tem o botão de cadastrar.
  void avaliacaoCount;
  return false;
}
