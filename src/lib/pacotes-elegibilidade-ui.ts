/**
 * Tipos e textos de elegibilidade de pacotes — sem Prisma.
 * Seguro para Client Components.
 */

export const PACOTES_INDISPONIVEIS_PARA_CONTA =
  "PACOTES_INDISPONIVEIS_PARA_CONTA" as const;

export type MotivoPacotesBloqueados =
  | "trial"
  | "pagamento_em_confirmacao"
  | "vencida"
  | "cancelada_ou_sem_plano";

export type ElegibilidadePacotes = {
  elegivel: boolean;
  motivo: MotivoPacotesBloqueados | null;
};

export const MSG_PACOTES_BLOQUEADOS: Record<MotivoPacotesBloqueados, string> = {
  trial:
    "Pacotes adicionais ficam disponíveis após a contratação e confirmação de um plano.",
  pagamento_em_confirmacao:
    "Seu pagamento ainda está em confirmação. Os pacotes serão liberados após a aprovação.",
  vencida:
    "Regularize sua assinatura para voltar a contratar pacotes adicionais.",
  cancelada_ou_sem_plano:
    "Escolha um novo plano para contratar pacotes adicionais.",
};

export const MSG_PACOTES_INDISPONIVEIS_GENERICA =
  "Pacotes adicionais disponíveis apenas para assinaturas ativas e confirmadas.";

/**
 * Monta o texto da tela bloqueada de Domínio próprio a partir dos nomes
 * dos planos ativos que incluem domínio (ordem já aplicada pelo caller).
 */
export function textoDominioIncluidoNosPlanos(nomesPlanos: string[]): {
  prefixo: string;
  nomes: string[];
  conjuncao: string | null;
  sufixoAntesDestaque: string;
  destaque: string;
  sufixoDepois: string;
} {
  const nomes = nomesPlanos.map((n) => n.trim()).filter(Boolean);

  if (nomes.length === 0) {
    return {
      prefixo: "Domínio próprio pode ser contratado como ",
      nomes: [],
      conjuncao: null,
      sufixoAntesDestaque: "",
      destaque: "pacote adicional",
      sufixoDepois: ".",
    };
  }

  if (nomes.length === 1) {
    return {
      prefixo: "Domínio próprio está incluído no plano ",
      nomes,
      conjuncao: null,
      sufixoAntesDestaque: ", ou pode ser contratado como ",
      destaque: "pacote adicional",
      sufixoDepois: ".",
    };
  }

  return {
    prefixo: "Domínio próprio está incluído nos planos ",
    nomes,
    conjuncao: " e ",
    sufixoAntesDestaque: ", ou pode ser contratado como ",
    destaque: "pacote adicional",
    sufixoDepois: ".",
  };
}

/** Junta nomes com vírgulas e “e” antes do último (pt-BR). */
export function juntarNomesPlanos(nomes: string[]): string {
  if (nomes.length === 0) return "";
  if (nomes.length === 1) return nomes[0]!;
  if (nomes.length === 2) return `${nomes[0]} e ${nomes[1]}`;
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}
