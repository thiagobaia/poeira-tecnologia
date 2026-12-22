import { z } from "zod";

/**
 * Diagnóstico financeiro da landing /sistema-para-barbearia.
 *
 * O mesmo cálculo roda no navegador (tela de resultado) e no servidor (card
 * "Projeção do diagnóstico" no painel), então os números nunca divergem.
 */

export const SABE_LUCRO = ["sim", "mais_ou_menos", "nao"] as const;

export const respostasDiagnosticoSchema = z.object({
  precoCorte: z.number().min(10).max(200),
  fazBarba: z.boolean(),
  precoBarba: z.number().min(0).max(200),
  clientesDia: z.number().int().min(1).max(40),
  diasSemana: z.union([z.literal(5), z.literal(6), z.literal(7)]),
  aluguel: z.number().min(0).max(100000),
  sabeLucro: z.enum(SABE_LUCRO),
});

export type RespostasDiagnostico = z.infer<typeof respostasDiagnosticoSchema>;

/** Semanas por mês (média). */
const SEMANAS_MES = 4.3;
/** Produtos 8% + energia/água 4% + outros 3%, sobre o faturamento. */
const CUSTO_OPERACIONAL = 0.15;
/** Parte dos clientes que faz corte + barba, quando a barba é cobrada à parte. */
const PARTE_COMBO = 0.4;
const HORAS_DIA = 10;

/*
 * Custos ocultos (médias do mercado BR), sobre o faturamento. Entram só no
 * lucro provável — o lucro estimado (otimista) continua como antes.
 */
const TAXA_CARTAO = 0.035;
const IMPOSTO = 0.05;
const PRODUTOS = 0.03;
const NO_SHOW = 0.08;
/** Parte da base que vem uma vez e não volta. */
const CLIENTES_SUMIDOS = 0.3;
export const MINUTOS_CORTE = 30;
export const MINUTOS_BARBA = 20;

export type ResultadoDiagnostico = {
  ticketMedio: number;
  faturamentoDia: number;
  faturamentoMes: number;
  custosOperacionais: number;
  custosTotais: number;
  lucroEstimado: number;
  lucroPorHora: number;
  lucroPorMinutoCorte: number;
  lucroPorMinutoBarba: number;
  /** Aluguel sobre o faturamento, em % (0–∞). */
  pesoAluguel: number;
  /** O que o barbeiro não está contando (R$/mês). */
  taxaCartao: number;
  imposto: number;
  produtos: number;
  perdaNoShow: number;
  /** Clientes por dia que vêm uma vez e não voltam. */
  clientesPerdidosDia: number;
  cortesPerdidosMes: number;
  perdaClientesSumidos: number;
  /** Soma de tudo acima. */
  totalInvisivel: number;
  /** Lucro estimado menos taxa, imposto, produtos e no-show. */
  lucroProvavel: number;
  lucroPorHoraProvavel: number;
  /** Diferença entre o otimista e o provável + receita dos clientes sumidos. */
  dinheiroNaMesa: number;
};

export function calcularDiagnostico(r: RespostasDiagnostico): ResultadoDiagnostico {
  const precoBarba = r.fazBarba ? r.precoBarba : 0;
  const ticketMedio = r.fazBarba
    ? r.precoCorte * (1 - PARTE_COMBO) + (r.precoCorte + precoBarba) * PARTE_COMBO
    : r.precoCorte;

  const faturamentoDia = ticketMedio * r.clientesDia;
  const faturamentoMes = faturamentoDia * r.diasSemana * SEMANAS_MES;
  const custosOperacionais = faturamentoMes * CUSTO_OPERACIONAL;
  const custosTotais = r.aluguel + custosOperacionais;
  const lucroEstimado = faturamentoMes - custosTotais;
  const horasMes = r.diasSemana * SEMANAS_MES * HORAS_DIA;

  const taxaCartao = faturamentoMes * TAXA_CARTAO;
  const imposto = faturamentoMes * IMPOSTO;
  const produtos = faturamentoMes * PRODUTOS;
  const perdaNoShow = faturamentoMes * NO_SHOW;
  const clientesPerdidosDia = Math.max(1, Math.round(r.clientesDia * CLIENTES_SUMIDOS));
  const cortesPerdidosMes = clientesPerdidosDia * r.diasSemana * SEMANAS_MES;
  const perdaClientesSumidos = cortesPerdidosMes * ticketMedio;
  const lucroProvavel = lucroEstimado - taxaCartao - imposto - produtos - perdaNoShow;
  const dinheiroNaMesa = lucroEstimado - lucroProvavel + perdaClientesSumidos;

  return {
    ticketMedio,
    faturamentoDia,
    faturamentoMes,
    custosOperacionais,
    custosTotais,
    lucroEstimado,
    lucroPorHora: lucroEstimado / horasMes,
    lucroPorMinutoCorte: (r.precoCorte * (1 - CUSTO_OPERACIONAL)) / MINUTOS_CORTE,
    lucroPorMinutoBarba: r.fazBarba
      ? (precoBarba * (1 - CUSTO_OPERACIONAL)) / MINUTOS_BARBA
      : 0,
    pesoAluguel: faturamentoMes > 0 ? (r.aluguel / faturamentoMes) * 100 : 0,
    taxaCartao,
    imposto,
    produtos,
    perdaNoShow,
    clientesPerdidosDia,
    cortesPerdidosMes,
    perdaClientesSumidos,
    totalInvisivel: dinheiroNaMesa,
    lucroProvavel,
    lucroPorHoraProvavel: lucroProvavel / horasMes,
    dinheiroNaMesa,
  };
}

const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const umaCasa = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const duasCasas = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "R$ 7.482" — valores do resultado não mostram centavos. */
export function reais(valor: number): string {
  const sinal = valor < 0 ? "-" : "";
  return `${sinal}R$\u00a0${inteiro.format(Math.abs(Math.round(valor)))}`;
}

/** "R$ 58,3" */
export function reais1(valor: number): string {
  return `R$\u00a0${umaCasa.format(valor)}`;
}

/** "R$ 0,87" */
export function reais2(valor: number): string {
  return `R$\u00a0${duasCasas.format(valor)}`;
}
