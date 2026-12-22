import type { CSSProperties } from "react";

export const FINANCEIRO_STRIPE = {
  receita: "var(--fin-receita)",
  despesa: "var(--fin-despesa)",
  lucro: "var(--fin-info)",
  info: "var(--fin-info)",
  atencao: "var(--fin-atencao)",
  servico: "var(--fin-servico)",
  produto: "var(--fin-produto)",
  plano: "var(--fin-plano)",
  accent: "var(--accent)",
} as const;

export type FinanceiroStripeColor = keyof typeof FINANCEIRO_STRIPE;

export function getFinanceiroStripeStyle(
  color: FinanceiroStripeColor,
): CSSProperties {
  return {
    ["--fin-stripe-color" as string]: FINANCEIRO_STRIPE[color],
  };
}
