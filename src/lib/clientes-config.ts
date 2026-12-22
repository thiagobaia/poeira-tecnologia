/**
 * Parâmetros de segmentação e listagem de clientes.
 * Ajuste aqui sem espalhar magic numbers pelo código.
 */
export const CLIENTES_CONFIG = {
  /** Clientes exibidos por página na listagem (/clientes). */
  PAGE_SIZE: 15,
  /**
   * Janela em meses exibida na aba "Melhores clientes" (visitas no período).
   * A ordenação da aba usa o total de agendamentos COMPARECEU (decrescente).
   */
  MESES_MELHORES_CLIENTES: 6,
} as const;

/** `dias` vem de diasClienteSumido (padroes-nicho): cada nicho tem o seu. */
export function getCutoffClienteSumido(dias: number, reference = new Date()) {
  const cutoff = new Date(reference);
  cutoff.setDate(cutoff.getDate() - dias);
  return cutoff;
}

export function getCutoffMelhoresClientes(reference = new Date()) {
  const cutoff = new Date(reference);
  cutoff.setMonth(cutoff.getMonth() - CLIENTES_CONFIG.MESES_MELHORES_CLIENTES);
  return cutoff;
}

export const MENSAGEM_CLIENTE_SUMIDO_PADRAO = (nome: string) =>
  `Oi ${nome}, sentimos sua falta! Que tal agendar um horário?`;

/** Mensagem pronta pra chamar de volta quem sumiu, no jeito de cada nicho. */
export function mensagemClienteSumido(nicho: string | null | undefined, nome: string): string {
  const primeiro = nome.trim().split(/\s+/)[0] || nome;
  if (nicho === "PETSHOP") {
    return `Oi ${primeiro}! Faz tempo que seu pet não vem pro banho por aqui. Quer que eu reserve um horário essa semana?`;
  }
  if (nicho === "ESTETICA") {
    return `Oi ${primeiro}, tudo bem? Sentimos sua falta por aqui! Quer agendar um horário pra se cuidar essa semana?`;
  }
  if (nicho === "BARBEARIA") {
    return `Fala ${primeiro}! Faz tempo que você não passa aqui. Bora dar um tapa no visual? Tenho horário essa semana.`;
  }
  return MENSAGEM_CLIENTE_SUMIDO_PADRAO(primeiro);
}
