/**
 * E-mails da plataforma que o admin pode personalizar (Configurações → E-mails).
 *
 * Sem personalização salva, cada e-mail sai com o layout completo do código
 * (lib/email). Com assunto/título/mensagem/botão salvos, sai no layout padrão
 * Poeira Tecnologia com o texto do admin. `ativo = false` para de enviar.
 *
 * Códigos de verificação e recuperação de senha ficam fora: são de segurança
 * e não podem ser desligados.
 */

export const EMAIL_CHAVES = [
  "boas_vindas",
  "pagamento_confirmado",
  "renovacao_confirmada",
  "pagamento_recusado",
  "assinatura_cancelada",
  "troca_metodo",
  "cobranca_servico",
] as const;

export type EmailChave = (typeof EMAIL_CHAVES)[number];

export type EmailCatalogoItem = {
  chave: EmailChave;
  nome: string;
  quando: string;
  /** Variáveis aceitas em assunto, título e mensagem: {{nome}}. */
  variaveis: readonly string[];
  padrao: {
    assunto: string;
    titulo: string;
    mensagem: string;
    botaoTexto: string;
  };
};

export const EMAIL_CATALOGO: Record<EmailChave, EmailCatalogoItem> = {
  boas_vindas: {
    chave: "boas_vindas",
    nome: "Boas-vindas",
    quando: "Quando o dono cria a conta (no quiz, depois que escolhe o endereço do site).",
    variaveis: ["nome", "negocio", "endereco", "plano", "dias_trial"],
    padrao: {
      assunto: "Bem-vindo à Poeira Tecnologia, {{nome}}! Seu teste de {{dias_trial}} dias começou.",
      titulo: "Bem-vindo, {{nome}}! 🎉",
      mensagem:
        "Sua conta foi criada. Você tem {{dias_trial}} dias grátis para testar tudo, sem cartão de crédito.\n\nSeu painel e seu site ficam em {{endereco}} — é por lá que você entra.",
      botaoTexto: "Entrar no meu painel →",
    },
  },
  pagamento_confirmado: {
    chave: "pagamento_confirmado",
    nome: "Pagamento confirmado",
    quando: "Primeira ativação de um plano pago.",
    variaveis: ["nome", "plano", "valor", "metodo"],
    padrao: {
      assunto: "Bem-vindo ao {{plano}}! — Poeira Tecnologia",
      titulo: "Bem-vindo ao {{plano}}!",
      mensagem:
        "Olá, {{nome}}!\n\nConfirmamos seu pagamento de {{valor}} via {{metodo}}. Sua assinatura do Plano {{plano}} está ativa.",
      botaoTexto: "Acessar meu painel →",
    },
  },
  renovacao_confirmada: {
    chave: "renovacao_confirmada",
    nome: "Mensalidade paga",
    quando: "Cada renovação confirmada.",
    variaveis: ["nome", "plano", "valor", "metodo"],
    padrao: {
      assunto: "Mensalidade paga — Poeira Tecnologia",
      titulo: "Mensalidade paga ✓",
      mensagem:
        "Olá, {{nome}}!\n\nRecebemos o pagamento de {{valor}} via {{metodo}} do Plano {{plano}}.",
      botaoTexto: "Acessar meu painel →",
    },
  },
  pagamento_recusado: {
    chave: "pagamento_recusado",
    nome: "Pagamento recusado",
    quando: "Cobrança não confirmada pelo Mercado Pago.",
    variaveis: ["nome", "plano", "metodo"],
    padrao: {
      assunto: "Pagamento não confirmado — Poeira Tecnologia",
      titulo: "Pagamento não confirmado",
      mensagem:
        "Olá, {{nome}}!\n\nNão conseguimos confirmar seu pagamento via {{metodo}}.\n\nVocê pode tentar de novo quando quiser.",
      botaoTexto: "Refazer checkout →",
    },
  },
  assinatura_cancelada: {
    chave: "assinatura_cancelada",
    nome: "Assinatura cancelada",
    quando: "Assinatura cancelada (pelo dono ou pelo Mercado Pago).",
    variaveis: ["nome", "plano"],
    padrao: {
      assunto: "Assinatura cancelada — Poeira Tecnologia",
      titulo: "Assinatura cancelada",
      mensagem: "Olá, {{nome}}!\n\nSua assinatura do Plano {{plano}} foi cancelada.",
      botaoTexto: "Escolher um plano →",
    },
  },
  troca_metodo: {
    chave: "troca_metodo",
    nome: "Troca de forma de pagamento",
    quando: "Dono troca entre Pix e cartão.",
    variaveis: ["nome", "metodo"],
    padrao: {
      assunto: "Método de pagamento atualizado — Poeira Tecnologia",
      titulo: "Método de pagamento atualizado",
      mensagem: "Olá, {{nome}}!\n\nSeu método de pagamento foi alterado para {{metodo}}.",
      botaoTexto: "Ver Meu Plano →",
    },
  },
  cobranca_servico: {
    chave: "cobranca_servico",
    nome: "Cobrança de serviço",
    quando: "Admin gera o link de pagamento de um serviço Poeira Tecnologia.",
    variaveis: ["nome", "servico", "valor"],
    padrao: {
      assunto: "Pagamento do serviço {{servico}} — Poeira Tecnologia",
      titulo: "Cobrança — {{servico}}",
      mensagem:
        "Olá, {{nome}}!\n\nGeramos o link de pagamento do serviço {{servico}} no valor de {{valor}}.",
      botaoTexto: "Pagar agora →",
    },
  },
};

export function isEmailChave(valor: unknown): valor is EmailChave {
  return typeof valor === "string" && (EMAIL_CHAVES as readonly string[]).includes(valor);
}

/** Troca {{variavel}} pelo valor; variável desconhecida fica vazia. */
export function preencherVariaveis(
  texto: string,
  vars: Record<string, string>,
  escapar: (v: string) => string = (v) => v,
): string {
  return texto.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, nome: string) =>
    escapar(vars[nome] ?? ""),
  );
}
