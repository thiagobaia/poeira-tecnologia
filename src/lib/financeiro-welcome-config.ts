/**
 * Estados da experiência de boas-vindas do Financeiro.
 *
 * - liberado SE financeiroDesbloqueado (definitivo — nunca mais welcome/celebração)
 * - transição SE temReceita E NÃO financeiroDesbloqueado (celebração uma vez)
 * - bloqueado SE NÃO temReceita E NÃO financeiroDesbloqueado
 *
 * "temReceita" = ao menos um MovimentoFinanceiro tipo RECEITA na unidade/escopo.
 */

export type FinanceiroWelcomeState = "bloqueado" | "transicao" | "liberado";

export function resolveFinanceiroWelcomeState(
  temReceita: boolean,
  financeiroDesbloqueado: boolean,
): FinanceiroWelcomeState {
  // Financeiro abre direto: nada de "desbloquear" com a primeira receita.
  void temReceita;
  void financeiroDesbloqueado;
  return "liberado";
}

export function shouldShowFinanceiroWelcome(
  state: FinanceiroWelcomeState,
): boolean {
  return state !== "liberado";
}
