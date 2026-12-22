/** Singular quando n é 1, plural nos demais: plural(n, "atendimento", "atendimentos"). */
export function plural(n: number, singular: string, pluralForm: string) {
  return n === 1 ? singular : pluralForm;
}
