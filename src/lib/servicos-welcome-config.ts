/**
 * Experiência de boas-vindas da tela de Serviços.
 *
 * Enquanto o tenant tiver menos serviços cadastrados que este valor, a
 * listagem normal é substituída pela experiência de setup. Com 1 serviço
 * o painel libera o catálogo completo (mesmo critério de clientes/planos).
 */
export const SERVICOS_WELCOME_THRESHOLD = 1;

/** Slots visuais de cards fantasma na experiência de boas-vindas. */
export const SERVICOS_WELCOME_GHOST_SLOTS = SERVICOS_WELCOME_THRESHOLD;

export function shouldShowServicosWelcome(servicoCount: number): boolean {
  // Módulo abre direto; a lista vazia já tem o botão de cadastrar.
  void servicoCount;
  return false;
}
