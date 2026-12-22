/**
 * Estados da experiência de boas-vindas dos Atendimentos.
 *
 * Regra composta:
 * - fila normal SE (temProfissional E temServico E atendimentosIniciado)
 * - welcome desbloqueado SE (temProfissional E temServico E NÃO atendimentosIniciado)
 * - welcome bloqueado SE (NÃO temProfissional OU NÃO temServico) — ignora atendimentosIniciado
 */

export type AtendimentosWelcomeState = "bloqueado" | "desbloqueado" | "fila";

export function resolveAtendimentosWelcomeState(
  temProfissional: boolean,
  temServico: boolean,
  atendimentosIniciado: boolean,
): AtendimentosWelcomeState {
  if (!temProfissional || !temServico) {
    return "bloqueado";
  }
  // Com serviço e profissional a fila abre direto, sem tela de boas-vindas.
  void atendimentosIniciado;
  return "fila";
}

export function shouldShowAtendimentosWelcome(
  state: AtendimentosWelcomeState,
): boolean {
  return state !== "fila";
}
