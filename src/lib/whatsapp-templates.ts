export type WhatsAppAgendamentoDados = {
  nome: string;
  telefone: string;
  data: string;
  hora: string;
  servico: string;
};

export type WhatsAppTemplatesConfig = {
  confirmar: string;
  cancelar: string;
  remarcar: string;
};

export const WHATSAPP_TEMPLATE_DEFAULTS = {
  confirmar:
    "Olá {nome}! Seu agendamento de {servico} foi confirmado para {data} às {hora}.",
  cancelar:
    "Olá {nome}, seu agendamento de {servico} em {data} às {hora} foi cancelado.",
  remarcar:
    "Olá {nome}! Seu agendamento de {servico} foi remarcado para {data} às {hora}.",
} as const;

export const WHATSAPP_TEMPLATE_VARS = [
  "{nome}",
  "{data}",
  "{hora}",
  "{servico}",
] as const;

export function aplicarTemplateWhatsApp(
  template: string,
  variaveis: Record<string, string>,
) {
  return template.replace(/\{(\w+)\}/g, (_, chave: string) => variaveis[chave] ?? `{${chave}}`);
}

export type WhatsAppTemplateTipo = "confirmar" | "cancelar" | "remarcar";

export function montarMensagemWhatsAppAgendamento(
  tipo: WhatsAppTemplateTipo,
  templates: WhatsAppTemplatesConfig,
  dados: WhatsAppAgendamentoDados,
) {
  const template =
    tipo === "confirmar"
      ? templates.confirmar
      : tipo === "cancelar"
        ? templates.cancelar
        : templates.remarcar;

  return aplicarTemplateWhatsApp(template, dados);
}
