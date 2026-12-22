import { formatarMoeda } from "@/lib/format";
import type { Regime } from "@/lib/fiscal/regimes";

export type ValoresParametroFiscal = Record<string, unknown>;

export type EntradaCalculadora = {
  receita: number;
  despesas: number;
  mesesAtivos: number;
  valores: ValoresParametroFiscal;
};

export type ResultadoCalculadora = {
  impostoEstimado: number | null;
  formula: string;
  detalhes: string[];
  faltaConfigurar?: boolean;
};

function obterNumero(valores: ValoresParametroFiscal, chave: string): number | null {
  const raw = valores[chave];
  if (raw === null || raw === undefined || raw === "") return null;
  const num = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(num) ? num : null;
}

function obterNumerosObrigatorios(
  valores: ValoresParametroFiscal,
  chaves: string[],
): { valores: Record<string, number>; faltando: string[] } {
  const obtidos: Record<string, number> = {};
  const faltando: string[] = [];

  for (const chave of chaves) {
    const num = obterNumero(valores, chave);
    if (num === null) {
      faltando.push(chave);
    } else {
      obtidos[chave] = num;
    }
  }

  return { valores: obtidos, faltando };
}

function resultadoFaltaConfigurar(
  formula: string,
  camposFaltando: string[],
): ResultadoCalculadora {
  return {
    impostoEstimado: null,
    faltaConfigurar: true,
    formula,
    detalhes: camposFaltando.map((campo) => `Configure o parâmetro: ${campo}`),
  };
}

function formatarPercentual(valor: number): string {
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`;
}

export function calcularMei(entrada: EntradaCalculadora): ResultadoCalculadora {
  const formulaBase = "DAS mensal × meses ativos";
  const { valores, faltando } = obterNumerosObrigatorios(entrada.valores, ["dasMensal"]);

  if (faltando.length > 0) {
    return resultadoFaltaConfigurar(formulaBase, faltando);
  }

  const dasMensal = valores.dasMensal;
  const impostoEstimado = dasMensal * entrada.mesesAtivos;

  return {
    impostoEstimado,
    formula: `DAS mensal (${formatarMoeda(dasMensal)}) × ${entrada.mesesAtivos} ${entrada.mesesAtivos === 1 ? "mês ativo" : "meses ativos"}`,
    detalhes: [
      `DAS mensal informado: ${formatarMoeda(dasMensal)}`,
      `Meses ativos no período: ${entrada.mesesAtivos}`,
      `Total estimado: ${formatarMoeda(impostoEstimado)}`,
    ],
  };
}

export function calcularSimplesNacional(entrada: EntradaCalculadora): ResultadoCalculadora {
  const formulaBase = "Receita bruta × alíquota efetiva";
  const { valores, faltando } = obterNumerosObrigatorios(entrada.valores, ["aliquotaEfetiva"]);

  if (faltando.length > 0) {
    return resultadoFaltaConfigurar(formulaBase, faltando);
  }

  const aliquotaEfetiva = valores.aliquotaEfetiva;
  const impostoEstimado = entrada.receita * (aliquotaEfetiva / 100);

  return {
    impostoEstimado,
    formula: `Receita bruta × alíquota efetiva (${formatarPercentual(aliquotaEfetiva)})`,
    detalhes: [
      `Receita bruta: ${formatarMoeda(entrada.receita)}`,
      `Alíquota efetiva: ${formatarPercentual(aliquotaEfetiva)}`,
      `Imposto estimado: ${formatarMoeda(impostoEstimado)}`,
    ],
  };
}

export function calcularLucroPresumido(entrada: EntradaCalculadora): ResultadoCalculadora {
  const formulaBase =
    "Base presumida × (IRPJ + CSLL) + Receita × (PIS + COFINS + ISS)";
  const campos = ["percentualPresuncao", "irpj", "csll", "pis", "cofins", "iss"];
  const { valores, faltando } = obterNumerosObrigatorios(entrada.valores, campos);

  if (faltando.length > 0) {
    return resultadoFaltaConfigurar(formulaBase, faltando);
  }

  const basePresumida = entrada.receita * (valores.percentualPresuncao / 100);
  const irpjCsll = basePresumida * ((valores.irpj + valores.csll) / 100);
  const pisCofinsIss = entrada.receita * ((valores.pis + valores.cofins + valores.iss) / 100);
  const impostoEstimado = irpjCsll + pisCofinsIss;

  return {
    impostoEstimado,
    formula: `Base presumida (${formatarPercentual(valores.percentualPresuncao)} da receita) × (IRPJ ${formatarPercentual(valores.irpj)} + CSLL ${formatarPercentual(valores.csll)}) + Receita × (PIS ${formatarPercentual(valores.pis)} + COFINS ${formatarPercentual(valores.cofins)} + ISS ${formatarPercentual(valores.iss)})`,
    detalhes: [
      `Receita bruta: ${formatarMoeda(entrada.receita)}`,
      `Base presumida (${formatarPercentual(valores.percentualPresuncao)}): ${formatarMoeda(basePresumida)}`,
      `IRPJ + CSLL sobre base (${formatarPercentual(valores.irpj + valores.csll)}): ${formatarMoeda(irpjCsll)}`,
      `PIS (${formatarPercentual(valores.pis)}): ${formatarMoeda(entrada.receita * (valores.pis / 100))}`,
      `COFINS (${formatarPercentual(valores.cofins)}): ${formatarMoeda(entrada.receita * (valores.cofins / 100))}`,
      `ISS (${formatarPercentual(valores.iss)}): ${formatarMoeda(entrada.receita * (valores.iss / 100))}`,
      `Total estimado: ${formatarMoeda(impostoEstimado)}`,
    ],
  };
}

export function calcularLucroReal(entrada: EntradaCalculadora): ResultadoCalculadora {
  const formulaBase = "Lucro × (IRPJ + CSLL) + Receita × (PIS + COFINS + ISS)";
  const campos = ["irpj", "csll", "pis", "cofins", "iss"];
  const { valores, faltando } = obterNumerosObrigatorios(entrada.valores, campos);

  if (faltando.length > 0) {
    return resultadoFaltaConfigurar(formulaBase, faltando);
  }

  const lucro = entrada.receita - entrada.despesas;
  const irpjCsll = lucro * ((valores.irpj + valores.csll) / 100);
  const pisCofinsIss = entrada.receita * ((valores.pis + valores.cofins + valores.iss) / 100);
  const impostoEstimado = irpjCsll + pisCofinsIss;

  return {
    impostoEstimado,
    formula: `Lucro (${formatarMoeda(lucro)}) × (IRPJ ${formatarPercentual(valores.irpj)} + CSLL ${formatarPercentual(valores.csll)}) + Receita × (PIS ${formatarPercentual(valores.pis)} + COFINS ${formatarPercentual(valores.cofins)} + ISS ${formatarPercentual(valores.iss)})`,
    detalhes: [
      `Receita bruta: ${formatarMoeda(entrada.receita)}`,
      `Despesas: ${formatarMoeda(entrada.despesas)}`,
      `Lucro (receita − despesas): ${formatarMoeda(lucro)}`,
      `IRPJ + CSLL sobre lucro (${formatarPercentual(valores.irpj + valores.csll)}): ${formatarMoeda(irpjCsll)}`,
      `PIS (${formatarPercentual(valores.pis)}): ${formatarMoeda(entrada.receita * (valores.pis / 100))}`,
      `COFINS (${formatarPercentual(valores.cofins)}): ${formatarMoeda(entrada.receita * (valores.cofins / 100))}`,
      `ISS (${formatarPercentual(valores.iss)}): ${formatarMoeda(entrada.receita * (valores.iss / 100))}`,
      `Total estimado: ${formatarMoeda(impostoEstimado)}`,
    ],
  };
}

export function calcularPessoaFisica(entrada: EntradaCalculadora): ResultadoCalculadora {
  const formulaBase = "Base de cálculo × alíquota IRPF";
  const { valores, faltando } = obterNumerosObrigatorios(entrada.valores, ["aliquotaIrpf"]);

  if (faltando.length > 0) {
    return resultadoFaltaConfigurar(formulaBase, faltando);
  }

  const baseCalculo = entrada.receita - entrada.despesas;
  const aliquotaIrpf = valores.aliquotaIrpf;
  const impostoEstimado = baseCalculo * (aliquotaIrpf / 100);

  return {
    impostoEstimado,
    formula: `(Receita − despesas) × alíquota IRPF (${formatarPercentual(aliquotaIrpf)})`,
    detalhes: [
      "Estimativa IRPF — pessoa física não recolhe DAS.",
      `Receita: ${formatarMoeda(entrada.receita)}`,
      `Despesas dedutíveis: ${formatarMoeda(entrada.despesas)}`,
      `Base de cálculo: ${formatarMoeda(baseCalculo)}`,
      `Alíquota IRPF: ${formatarPercentual(aliquotaIrpf)}`,
      `Imposto estimado: ${formatarMoeda(impostoEstimado)}`,
    ],
  };
}

export function calcularNenhum(): ResultadoCalculadora {
  return {
    impostoEstimado: null,
    formula: "Sem cálculo — configure seu regime",
    detalhes: ["Selecione um regime tributário e preencha os parâmetros fiscais."],
  };
}

const FORMULAS_BASE_REGIME: Partial<Record<Regime, string>> = {
  MEI: "DAS mensal × meses ativos",
  SIMPLES_NACIONAL: "Receita bruta × alíquota efetiva",
  LUCRO_PRESUMIDO:
    "Base presumida × (IRPJ + CSLL) + Receita × (PIS + COFINS + ISS)",
  LUCRO_REAL: "Lucro × (IRPJ + CSLL) + Receita × (PIS + COFINS + ISS)",
  PESSOA_FISICA: "(Receita − despesas) × alíquota IRPF",
};

export function obterFormulaRegime(regime: Regime | string): string | null {
  if (regime in FORMULAS_BASE_REGIME) {
    return FORMULAS_BASE_REGIME[regime as Regime] ?? null;
  }

  return null;
}

export function calcularImpostoEstimado(
  regime: Regime,
  entrada: EntradaCalculadora,
): ResultadoCalculadora {
  switch (regime) {
    case "MEI":
      return calcularMei(entrada);
    case "SIMPLES_NACIONAL":
      return calcularSimplesNacional(entrada);
    case "LUCRO_PRESUMIDO":
      return calcularLucroPresumido(entrada);
    case "LUCRO_REAL":
      return calcularLucroReal(entrada);
    case "PESSOA_FISICA":
      return calcularPessoaFisica(entrada);
    case "NENHUM":
    default:
      return calcularNenhum();
  }
}
