import { PLATAFORMA_INSIGHTS_CONFIG } from "@/lib/plataforma-insights-config";

/**
 * Experiência de boas-vindas da tela de Produtos.
 *
 * THRESHOLD = 1: a experiência só aparece com ZERO produtos cadastrados.
 * Com 1 ou mais, exibe catálogo normal + Poeira Tecnologia Insights.
 */
export const PRODUTOS_WELCOME_THRESHOLD = 1;

/** Slots visuais de cards fantasma na experiência de boas-vindas. */
export const PRODUTOS_WELCOME_GHOST_SLOTS = PRODUTOS_WELCOME_THRESHOLD;

/** Thresholds do Poeira Tecnologia Insights — catálogo e vendas no período. */
export const PRODUTOS_INSIGHTS_CONFIG = {
  /** Vendas mínimas no período para indicador de maturidade. */
  minVendasHistorico: 10,

  /** Vendas mínimas para análise inteligente de receita e margem. */
  minVendasInteligente: 20,

  /** Produtos críticos mínimos para destacar o mais urgente. */
  minProdutosCriticosInteligente: 2,
} as const;

export function shouldShowProdutosWelcome(produtoCount: number): boolean {
  // Módulo abre direto; a lista vazia já tem o botão de cadastrar.
  void produtoCount;
  return false;
}
