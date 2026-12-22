/**
 * Experiência de boas-vindas da tela de Clientes.
 *
 * THRESHOLD = 1: a experiência só aparece com ZERO clientes cadastrados.
 * Com 1 ou mais, exibe listagem normal + Poeira Tecnologia Insights.
 */
export const CLIENTES_WELCOME_THRESHOLD = 1;

/** Slots visuais de cards fantasma na experiência de boas-vindas. */
export const CLIENTES_WELCOME_GHOST_SLOTS = CLIENTES_WELCOME_THRESHOLD;

export function shouldShowClientesWelcome(clienteCount: number): boolean {
  // Módulo abre direto; a lista vazia já tem o botão de cadastrar.
  void clienteCount;
  return false;
}
