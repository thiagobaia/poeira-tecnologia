/**
 * Cobrança proporcional de pacote (add-on) no meio do ciclo.
 * Espelha a regra de upgrade: ciclo padrão de 30 dias, fração pelos dias restantes.
 *
 * valorProporcional = (valorMensal / diasNoCiclo) × diasRestantes
 * Se diasRestantes <= 0 (renovação hoje ou já passou): cobra o valor cheio do mês.
 */

const CICLO_DIAS = 30;
const MIN_COBRANCA_RS = 0.01;

export type ValorProporcionalPacote = {
  valorProporcional: number;
  valorMensal: number;
  diasRestantes: number;
  diasNoCiclo: number;
  fracaoCiclo: number;
  /** true quando cobrança imediata é o valor cheio (fim de ciclo / sem data). */
  cobrancaCheia: boolean;
};

function arredondarCentavos(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/**
 * Calcula o valor avulso proporcional até a renovação.
 *
 * @param valorMensalPacote preço mensal do pacote (R$)
 * @param dataCompra momento da compra (default: agora)
 * @param dataRenovacao `Subscription.renovaEm` (ou `proximaCobranca`)
 */
export function calcularValorProporcionalPacote(
  valorMensalPacote: number,
  dataCompra: Date,
  dataRenovacao: Date | string | null | undefined,
): ValorProporcionalPacote {
  const mensal = Math.max(0, Number(valorMensalPacote) || 0);
  const compra = dataCompra instanceof Date ? dataCompra : new Date(dataCompra);
  const fim = dataRenovacao ? new Date(dataRenovacao) : null;

  let diasRestantes = 0;
  if (fim && !Number.isNaN(fim.getTime()) && !Number.isNaN(compra.getTime())) {
    const ms = fim.getTime() - compra.getTime();
    diasRestantes = Math.max(
      0,
      Math.min(CICLO_DIAS, Math.ceil(ms / (1000 * 60 * 60 * 24))),
    );
  }

  const diasNoCiclo = CICLO_DIAS;

  // Sem data de renovação ou renovação hoje/passada → cobra mês cheio.
  if (diasRestantes <= 0) {
    const valorCheio = arredondarCentavos(mensal);
    return {
      valorProporcional: valorCheio < MIN_COBRANCA_RS ? 0 : valorCheio,
      valorMensal: mensal,
      diasRestantes: 0,
      diasNoCiclo,
      fracaoCiclo: 1,
      cobrancaCheia: true,
    };
  }

  const fracaoCiclo = diasRestantes / diasNoCiclo;
  const bruto = (mensal / diasNoCiclo) * diasRestantes;
  const valorProporcional = arredondarCentavos(bruto);
  const cobravel =
    valorProporcional < MIN_COBRANCA_RS ? 0 : valorProporcional;

  return {
    valorProporcional: cobravel,
    valorMensal: mensal,
    diasRestantes,
    diasNoCiclo,
    fracaoCiclo,
    cobrancaCheia: false,
  };
}

/** Soma valores proporcionais de vários pacotes (mesmo ciclo). */
export function somarValorProporcionalPacotes(
  itens: { valorMensal: number; quantidade?: number }[],
  dataCompra: Date,
  dataRenovacao: Date | string | null | undefined,
): ValorProporcionalPacote & { itens: ValorProporcionalPacote[] } {
  const detalhe = itens.map((item) => {
    const qtd = Math.max(1, Math.floor(Number(item.quantidade) || 1));
    const base = calcularValorProporcionalPacote(
      Number(item.valorMensal) * qtd,
      dataCompra,
      dataRenovacao,
    );
    return base;
  });

  const valorProporcional = arredondarCentavos(
    detalhe.reduce((acc, d) => acc + d.valorProporcional, 0),
  );
  const valorMensal = arredondarCentavos(
    detalhe.reduce((acc, d) => acc + d.valorMensal, 0),
  );
  const primeiro = detalhe[0];

  return {
    valorProporcional,
    valorMensal,
    diasRestantes: primeiro?.diasRestantes ?? 0,
    diasNoCiclo: CICLO_DIAS,
    fracaoCiclo: primeiro?.fracaoCiclo ?? 1,
    cobrancaCheia: primeiro?.cobrancaCheia ?? true,
    itens: detalhe,
  };
}
