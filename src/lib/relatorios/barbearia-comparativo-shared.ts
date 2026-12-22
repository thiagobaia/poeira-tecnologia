import { formatarMoeda } from "@/lib/format";
export type MetricasComparativo = {
  receitaTotal: number;
  compareceu: number;
  clientesAtendidos: number;
  receitaComplementar: number;
};

export type DeltaMetrica = {
  atual: number;
  anterior: number;
  variacaoPct: number;
  positivo: boolean;
};

export type ComparativoTemporal =
  | {
      valido: true;
      metricasAnteriores: MetricasComparativo;
      deltas: {
        receita: DeltaMetrica;
        atendimentos: DeltaMetrica;
        clientesAtendidos: DeltaMetrica;
        receitaComplementar: DeltaMetrica;
      };
    }
  | { valido: false };

export type ComparativoInsightProsa = {
  texto: string;
  tone: "success" | "danger";
};

export function calcularDeltaMetrica(atual: number, anterior: number): DeltaMetrica {
  if (anterior === 0) {
    if (atual === 0) {
      return { atual, anterior, variacaoPct: 0, positivo: true };
    }
    return { atual, anterior, variacaoPct: 100, positivo: true };
  }

  const variacaoPct = ((atual - anterior) / anterior) * 100;
  return {
    atual,
    anterior,
    variacaoPct,
    positivo: variacaoPct >= 0,
  };
}

export function buildComparativoTemporal(
  metricasAtuais: MetricasComparativo,
  metricasAnteriores: MetricasComparativo,
): Extract<ComparativoTemporal, { valido: true }> {
  return {
    valido: true,
    metricasAnteriores,
    deltas: {
      receita: calcularDeltaMetrica(
        metricasAtuais.receitaTotal,
        metricasAnteriores.receitaTotal,
      ),
      atendimentos: calcularDeltaMetrica(
        metricasAtuais.compareceu,
        metricasAnteriores.compareceu,
      ),
      clientesAtendidos: calcularDeltaMetrica(
        metricasAtuais.clientesAtendidos,
        metricasAnteriores.clientesAtendidos,
      ),
      receitaComplementar: calcularDeltaMetrica(
        metricasAtuais.receitaComplementar,
        metricasAnteriores.receitaComplementar,
      ),
    },
  };
}

function formatMoeda(v: number) {
  return formatarMoeda(v);
}

function pctAbs(variacaoPct: number) {
  return Math.abs(variacaoPct).toFixed(0).replace(".", ",");
}

function direcao(positivo: boolean) {
  return positivo ? "acima" : "abaixo";
}

function deltaTemSinal(delta: DeltaMetrica) {
  return delta.atual > 0 || delta.anterior > 0;
}

export function formatComparativoReceita(delta: DeltaMetrica): ComparativoInsightProsa | null {
  if (!deltaTemSinal(delta)) return null;
  const { positivo, variacaoPct, atual } = delta;
  const texto =
    atual > 0
      ? `Faturou ${formatMoeda(atual)}, ${pctAbs(variacaoPct)}% ${direcao(positivo)} do período anterior.`
      : `${pctAbs(variacaoPct)}% ${direcao(positivo)} do período anterior em receita.`;
  return { texto, tone: positivo ? "success" : "danger" };
}

export function formatComparativoAtendimentos(
  delta: DeltaMetrica,
): ComparativoInsightProsa | null {
  if (!deltaTemSinal(delta)) return null;
  const { positivo, variacaoPct, atual } = delta;
  const label =
    atual === 1 ? "1 atendimento" : `${atual} atendimentos`;
  const texto = `${label}, ${pctAbs(variacaoPct)}% ${direcao(positivo)} do período anterior.`;
  return { texto, tone: positivo ? "success" : "danger" };
}

export function formatComparativoClientes(
  delta: DeltaMetrica,
): ComparativoInsightProsa | null {
  if (!deltaTemSinal(delta)) return null;
  const { positivo, variacaoPct, atual } = delta;
  const label =
    atual === 1 ? "1 cliente atendido" : `${atual} clientes atendidos`;
  const texto = `${label}, ${pctAbs(variacaoPct)}% ${direcao(positivo)} do período anterior.`;
  return { texto, tone: positivo ? "success" : "danger" };
}

export function formatComparativoReceitaComplementar(
  delta: DeltaMetrica,
): ComparativoInsightProsa | null {
  if (!deltaTemSinal(delta)) return null;
  const { positivo, variacaoPct, atual } = delta;
  const texto =
    atual > 0
      ? `Receita complementar de ${formatMoeda(atual)}, ${pctAbs(variacaoPct)}% ${direcao(positivo)} do período anterior.`
      : `${pctAbs(variacaoPct)}% ${direcao(positivo)} do período anterior em receita complementar.`;
  return { texto, tone: positivo ? "success" : "danger" };
}
