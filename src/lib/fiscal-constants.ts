export const TIPOS_JURIDICOS = [
  { value: "PF", label: "Pessoa Física" },
  { value: "MEI", label: "MEI" },
  { value: "ME", label: "ME" },
  { value: "EPP", label: "EPP" },
  { value: "LTDA_SLU", label: "LTDA SLU" },
] as const;

export const REGIMES_TRIBUTARIOS = [
  { value: "MEI", label: "MEI" },
  { value: "SIMPLES_NACIONAL", label: "Simples Nacional" },
  { value: "LUCRO_PRESUMIDO", label: "Lucro Presumido" },
  { value: "LUCRO_REAL", label: "Lucro Real" },
] as const;

export const TIPOS_PRESTADOR = [
  { value: "AUTONOMO", label: "Autônomo" },
  { value: "MEI", label: "MEI" },
  { value: "PJ", label: "PJ" },
  { value: "CLT", label: "CLT" },
] as const;

export const LIMITE_MEI_PADRAO = 81_000;

export const MESES_NOMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export function labelTipoJuridico(value: string | null | undefined): string {
  return TIPOS_JURIDICOS.find((item) => item.value === value)?.label ?? "—";
}

export function labelRegimeTributario(value: string | null | undefined): string {
  return REGIMES_TRIBUTARIOS.find((item) => item.value === value)?.label ?? "—";
}

export function labelTipoPrestador(value: string | null | undefined): string {
  return TIPOS_PRESTADOR.find((item) => item.value === value)?.label ?? "—";
}
