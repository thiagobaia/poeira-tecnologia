/**
 * Dados fixos da landing /sistema-para-barbearia (v2).
 *
 * Oferta e respostas-exemplo do painel ficam num lugar só.
 */

/** Todo CTA da landing leva ao diagnóstico, nunca ao cadastro tradicional. */
export const DIAGNOSTICO_HREF = "#diagnostico";
export const URL_PAGINA = "https://poeira.tech/sistema-para-barbearia";

export const OFERTA = {
  diasTrial: 7,
} as const;

/** Plano de entrada vindo do banco (ver obterPlanoEntradaNicho). */
export type PlanoEntradaBarbearia = {
  nome: string;
  preco: number;
  precoPromocional: number | null;
  promocaoAte: Date | null;
} | null;

/** Preço que o cliente paga hoje: promocional válido ou cheio. */
export function precoEfetivo(plano: PlanoEntradaBarbearia): number | null {
  return plano ? (plano.precoPromocional ?? plano.preco) : null;
}

/** Vaga de Fundador do lote ativo da barbearia (null = encerrado/sem vaga). */
export type FundadorBarbearia = {
  nomeAncora: string;
  precoAncora: number;
  precoLote: number;
  vagasRestantes: number;
} | null;

/** Respostas-exemplo (fictícias), num painel identificado como exemplo. */
export const RESPOSTAS = [
  {
    pergunta:
      "Qual é o dia da semana que mais te dá lucro real — não faturamento, lucro?",
    rotuloPainel: "Dia que mais dá lucro",
    valor: "Quinta · R$ 1.284",
    valorPainel: "Quinta-feira",
    detalhePainel: "R$ 1.284 de lucro real",
  },
  {
    pergunta:
      "Quantos dos seus clientes vieram uma única vez nos últimos 90 dias e nunca mais voltaram?",
    rotuloPainel: "Vieram 1 vez e não voltaram",
    valor: "37 clientes",
    valorPainel: "37 clientes",
    detalhePainel: "nos últimos 90 dias",
  },
  {
    pergunta:
      "Quanto você realmente ganha por hora trabalhada, descontando tudo?",
    rotuloPainel: "Seu ganho real por hora",
    valor: "R$ 58/h",
    valorPainel: "R$ 58/h",
    detalhePainel: "já descontados os custos",
  },
] as const;

/** Lucro por dia do painel-exemplo (barras). Quinta é o pico. */
export const LUCRO_SEMANA = [
  { dia: "Seg", valor: 0.38 },
  { dia: "Ter", valor: 0.52 },
  { dia: "Qua", valor: 0.61 },
  { dia: "Qui", valor: 1 },
  { dia: "Sex", valor: 0.74 },
  { dia: "Sáb", valor: 0.66 },
] as const;
