/**
 * Configuração de produto do Poeira Tecnologia Insights (Serviços e Clientes).
 * Valores conservadores — recalibrar com dados reais de clientes.
 */
export const PLATAFORMA_INSIGHTS_CONFIG = {
  /** Janela principal de análise exibida na faixa. */
  periodoDias: 90,

  /** Histórico máximo buscado no banco (meses × 30 dias). */
  historicoMeses: 12,

  /** Mínimo de comparecimentos no histórico para indicador de maturidade. */
  minAgendamentosHistorico: 20,

  /** Atendimentos mínimos por serviço no período (eficiência e reajuste). */
  minAtendimentosServico: 30,

  /** Atendimentos mínimos no período anterior para detectar declínio. */
  minAtendimentosPeriodoDeclinio: 15,

  /** Queda percentual mínima entre períodos consecutivos. */
  minQuedaPercentualDeclinio: 25,

  /** Participação mínima na demanda do período (reajuste). */
  minTaxaOcupacaoReajuste: 10,

  /** Serviços ativos mínimos na mesma categoria para comparar preço. */
  minServicosPorCategoria: 2,

  /** Preço abaixo desta fração da média da categoria sugere reajuste. */
  toleranciaPrecoVsMediaCategoria: 0.98,

  /** Janela em dias para combinar serviços em visitas distintas. */
  janelaComboDias: 14,

  /** Clientes distintos mínimos que combinaram o par (gate do combo). */
  minClientesCombo: 12,

  /** Desconto sugerido ao formalizar combo (%). */
  descontoComboPercentual: 8,

  /** Visitas mínimas por cliente para calcular padrão de frequência (risco inteligente). */
  minVisitasClienteFrequencia: 3,

  /** Clientes com histórico suficiente para ativar risco de abandono inteligente. */
  minClientesHistoricoRisco: 8,

  /** Multiplicador sobre a frequência média para sinalizar abandono. */
  fatorAtrasoAbandono: 1.5,

  /** Dias mínimos sem visitar para aparecer no slot "Cliente em risco". */
  minDiasSemVisitarRisco: 30,
} as const;

export type PlataformaInsightsConfig = typeof PLATAFORMA_INSIGHTS_CONFIG;

/**
 * Período anterior válido para comparativo temporal em Relatórios:
 * o início do intervalo anterior deve ser >= data de criação da unidade.
 * Unidades novas ficam sem comparativo até acumularem histórico suficiente.
 */
export function isComparativoTemporalValido(
  inicioPeriodoAnterior: Date,
  unidadeCreatedAt: Date | null | undefined,
): boolean {
  if (!unidadeCreatedAt) return false;
  return inicioPeriodoAnterior.getTime() >= unidadeCreatedAt.getTime();
}
