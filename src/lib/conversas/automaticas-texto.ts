/** Textos das mensagens automáticas (usados na tela e no envio). */
export const LEMBRETE_PADRAO = "Oi {nome}! Passando pra lembrar do seu horário amanhã, {data} às {hora}: {servico}. Você confirma? Responda SIM. Se não puder vir, me avisa por aqui.";
export const AVALIACAO_PADRAO = "Oi {nome}! Obrigado pela visita. Como foi o atendimento? Leva 10 segundos: {link}";

export const primeiroNome = (nome: string | null | undefined) => (nome ?? "").trim().split(/\s+/)[0] || "tudo bem";

export function preencher(texto: string, v: Record<string, string>) {
  return texto.replace(/\{(\w+)\}/g, (tudo, k: string) => v[k] ?? tudo);
}
