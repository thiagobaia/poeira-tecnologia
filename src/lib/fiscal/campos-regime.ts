import type { Regime } from "@/lib/fiscal/regimes";

export type TipoCampoFiscal = "percentual" | "moeda";

export type CampoFiscal = {
  chave: string;
  label: string;
  tipo: TipoCampoFiscal;
  ajuda?: string;
};

const CAMPOS_LUCRO_TRIBUTOS: CampoFiscal[] = [
  { chave: "irpj", label: "IRPJ (%)", tipo: "percentual" },
  { chave: "csll", label: "CSLL (%)", tipo: "percentual" },
  { chave: "pis", label: "PIS (%)", tipo: "percentual" },
  { chave: "cofins", label: "COFINS (%)", tipo: "percentual" },
  { chave: "iss", label: "ISS (%)", tipo: "percentual" },
];

export const CAMPOS_POR_REGIME: Partial<Record<Regime, CampoFiscal[]>> = {
  MEI: [
    {
      chave: "dasMensal",
      label: "Valor do DAS mensal (R$)",
      tipo: "moeda",
    },
  ],
  SIMPLES_NACIONAL: [
    {
      chave: "aliquotaEfetiva",
      label: "Alíquota efetiva (%)",
      tipo: "percentual",
    },
  ],
  LUCRO_PRESUMIDO: [
    {
      chave: "percentualPresuncao",
      label: "Percentual de presunção (%)",
      tipo: "percentual",
    },
    ...CAMPOS_LUCRO_TRIBUTOS,
  ],
  LUCRO_REAL: [...CAMPOS_LUCRO_TRIBUTOS],
  PESSOA_FISICA: [
    {
      chave: "aliquotaIrpf",
      label: "Alíquota IRPF (%)",
      tipo: "percentual",
    },
  ],
};

export function camposDoRegime(regime: string | null | undefined): CampoFiscal[] {
  if (!regime || !(regime in CAMPOS_POR_REGIME)) {
    return [];
  }

  return CAMPOS_POR_REGIME[regime as Regime] ?? [];
}

export function regimeTemCamposFiscais(regime: string | null | undefined): boolean {
  return camposDoRegime(regime).length > 0;
}

export function parseNumeroBr(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  let str = String(value).trim();
  if (!str) {
    return null;
  }

  str = str.replace(/[R$\s]/g, "");

  if (str.includes(",")) {
    str = str.replace(/\./g, "").replace(",", ".");
  }

  const num = Number(str);
  return Number.isFinite(num) ? num : null;
}

export function montarValoresFiscais(
  regime: string | undefined,
  raw: Record<string, unknown> | undefined,
): Record<string, number> | null {
  const campos = camposDoRegime(regime);
  if (campos.length === 0) {
    return null;
  }

  const valores: Record<string, number> = {};

  for (const campo of campos) {
    const num = parseNumeroBr(raw?.[campo.chave]);
    if (num !== null) {
      valores[campo.chave] = num;
    }
  }

  return valores;
}
