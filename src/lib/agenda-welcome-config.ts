/**
 * Estados da experiência de boas-vindas da Agenda.
 *
 * Regra composta:
 * - grade normal SE (temProfissional E temServico E agendaIniciada)
 * - welcome desbloqueado SE (temProfissional E temServico E NÃO agendaIniciada)
 * - welcome bloqueado SE (NÃO temProfissional OU NÃO temServico) — ignora agendaIniciada
 */

export type AgendaWelcomeState = "bloqueado" | "desbloqueado" | "grade";

export function resolveAgendaWelcomeState(
  temProfissional: boolean,
  temServico: boolean,
  agendaIniciada: boolean,
): AgendaWelcomeState {
  if (!temProfissional || !temServico) {
    return "bloqueado";
  }
  // Com serviço e profissional a agenda abre direto, sem tela de boas-vindas.
  void agendaIniciada;
  return "grade";
}

export function shouldShowAgendaWelcome(state: AgendaWelcomeState): boolean {
  return state !== "grade";
}
