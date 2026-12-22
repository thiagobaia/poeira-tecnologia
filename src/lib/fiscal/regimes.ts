export const TIPOS_JURIDICOS = [
  "MEI",
  "ME",
  "EPP",
  "LTDA",
  "LTDA_SLU",
  "PESSOA_FISICA",
  "OUTRO",
] as const;

export type TipoJuridico = (typeof TIPOS_JURIDICOS)[number];

export const REGIMES = [
  "MEI",
  "SIMPLES_NACIONAL",
  "LUCRO_PRESUMIDO",
  "LUCRO_REAL",
  "PESSOA_FISICA",
  "NENHUM",
] as const;

export type Regime = (typeof REGIMES)[number];

export const LABELS_TIPO_JURIDICO: Record<TipoJuridico, string> = {
  MEI: "MEI",
  ME: "Microempresa (ME)",
  EPP: "Empresa de Pequeno Porte (EPP)",
  LTDA: "LTDA",
  LTDA_SLU: "LTDA SLU",
  PESSOA_FISICA: "Pessoa Física",
  OUTRO: "Outro",
};

export const LABELS_REGIME: Record<Regime, string> = {
  MEI: "MEI",
  SIMPLES_NACIONAL: "Simples Nacional",
  LUCRO_PRESUMIDO: "Lucro Presumido",
  LUCRO_REAL: "Lucro Real",
  PESSOA_FISICA: "Pessoa Física (IRPF)",
  NENHUM: "Nenhum / não definido",
};

export const MATRIZ_REGIMES: Record<TipoJuridico, readonly Regime[]> = {
  MEI: ["MEI"],
  ME: ["SIMPLES_NACIONAL", "LUCRO_PRESUMIDO", "LUCRO_REAL"],
  EPP: ["SIMPLES_NACIONAL", "LUCRO_PRESUMIDO", "LUCRO_REAL"],
  LTDA: ["SIMPLES_NACIONAL", "LUCRO_PRESUMIDO", "LUCRO_REAL"],
  LTDA_SLU: ["SIMPLES_NACIONAL", "LUCRO_PRESUMIDO", "LUCRO_REAL"],
  PESSOA_FISICA: ["PESSOA_FISICA"],
  OUTRO: [...REGIMES],
};

export function regimesPermitidos(tipoJuridico: TipoJuridico): Regime[] {
  return [...MATRIZ_REGIMES[tipoJuridico]];
}

export function regimeUnicoTravado(tipoJuridico: TipoJuridico): Regime | null {
  if (tipoJuridico === "MEI") return "MEI";
  if (tipoJuridico === "PESSOA_FISICA") return "PESSOA_FISICA";
  return null;
}

export function labelTipoJuridico(tipo: TipoJuridico | string | null | undefined): string {
  if (tipo && tipo in LABELS_TIPO_JURIDICO) {
    return LABELS_TIPO_JURIDICO[tipo as TipoJuridico];
  }
  return "—";
}

export function labelRegime(regime: Regime | string | null | undefined): string {
  if (regime && regime in LABELS_REGIME) {
    return LABELS_REGIME[regime as Regime];
  }
  return "—";
}
