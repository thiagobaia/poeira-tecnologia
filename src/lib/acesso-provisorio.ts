/**
 * Acesso provisório após PreApproval authorized (aguarda 1ª cobrança).
 * Regras puras — sem Prisma / sem HTTP. Nunca significa pagamento confirmado.
 * Seguro para import em Client Components (sem @/generated/prisma).
 *
 * Franquia: 10 tentativas/mês (conta); duração da janela: 2h fixas.
 */

import {
  cobraEmRetry,
  cobraRecusada,
  mpStatusRejeicaoDefinitiva,
} from "@/lib/mp-cobranca-status";

/** Duração fixa: 2 horas. Não renova em retry/webhook/troca de plano. */
export const ACESSO_PROVISORIO_MS = 2 * 60 * 60 * 1000;

/**
 * Fallback estático do provisório (sem nome do plano).
 * Preferir `mensagemProvisorioCanonico(planoNome)` em `estado-conta-canonico`.
 */
export const MSG_ACESSO_PROVISORIO =
  "Acesso provisório ativo — você está usando os benefícios do plano enquanto confirmamos o pagamento.";

/** Aguardando Pix/boleto — só quando o método é realmente Pix/boleto. */
export const MSG_AGUARDANDO_PIX =
  "Aguardando pagamento via Pix/boleto. Sua assinatura é ativada assim que confirmarmos.";

/** Cartão authorized sem janela — alinhado a `MSG_CANONICO_AGUARDANDO_CONFIRMACAO`. */
export const MSG_AGUARDANDO_CONFIRMACAO =
  "Pagamento em confirmação. O acesso definitivo é liberado após a aprovação.";

export const MSG_ASSINATURA_ATIVA = "Assinatura ativa.";

export const MSG_PAGAMENTO_RECUSADO =
  "Não conseguimos confirmar seu pagamento. Refaça o checkout para continuar.";

export const MSG_PAGAMENTO_NAO_CONFIRMADO = MSG_PAGAMENTO_RECUSADO;

/**
 * mpStatus gravado em tentativas PENDENTES órfãs encerradas em cascata
 * quando outra 1ª cobrança da mesma conta foi recusada.
 */
export const MP_STATUS_ENCERRADA_POR_RECUSA_TENTATIVA =
  "encerrada_por_recusa_de_tentativa";

/** Só “Plano atual” quando vigente e pago (ou período já pago pós-cancelamento). */
export function modoEhPlanoAtualVigente(
  modo:
    | "trial"
    | "ativo"
    | "acesso_provisorio"
    | "aguardando_pix"
    | "aguardando_confirmacao"
    | "recusado"
    | "cancelado_com_acesso"
    | "vencido"
    | "cancelado"
    | "nenhum_plano",
): boolean {
  return modo === "ativo" || modo === "cancelado_com_acesso";
}

export type TituloPlanoExibicao = {
  ehPlanoAtual: boolean;
  /** Label superior (eyebrow). */
  eyebrow: string;
  /** Título principal. */
  titulo: string;
  /** Linha de apoio (plano escolhido, vencido há X, acesso até…). */
  subtitulo: string | null;
};

function diasCalendarioEntre(de: Date, ate: Date): number {
  return Math.max(
    0,
    Math.ceil((ate.getTime() - de.getTime()) / (1000 * 60 * 60 * 24)),
  );
}

/**
 * Títulos do card “Meu Plano” por modo.
 * Recusa nunca aparece como “Plano atual”.
 * Seguro em Client Components.
 */
export function tituloPlanoPorModo(
  selecao: {
    modo:
      | "trial"
      | "ativo"
      | "acesso_provisorio"
      | "aguardando_pix"
      | "aguardando_confirmacao"
      | "recusado"
      | "cancelado_com_acesso"
      | "vencido"
      | "cancelado"
      | "nenhum_plano";
    assinatura: { plan: { nome: string } } | null;
    acessoAte: Date | null;
  },
  agora: Date = new Date(),
): TituloPlanoExibicao {
  const nomePlano = selecao.assinatura?.plan.nome?.trim() || null;

  switch (selecao.modo) {
    case "ativo":
      return {
        ehPlanoAtual: true,
        eyebrow: "Plano atual",
        titulo: nomePlano ?? "Plano",
        subtitulo: null,
      };
    case "cancelado_com_acesso": {
      const fim = selecao.acessoAte;
      if (!fim) {
        return {
          ehPlanoAtual: true,
          eyebrow: "Plano atual",
          titulo: nomePlano ?? "Plano",
          subtitulo: "Renovação automática cancelada",
        };
      }
      const dias = diasCalendarioEntre(agora, fim);
      const dataFmt = fim.toLocaleDateString("pt-BR");
      const diasTxt =
        dias === 1 ? "1 dia restante" : `${dias} dias restantes`;
      return {
        ehPlanoAtual: true,
        eyebrow: "Plano atual",
        titulo: nomePlano ?? "Plano",
        subtitulo: `Acesso até ${dataFmt} (${diasTxt})`,
      };
    }
    case "recusado":
      return {
        ehPlanoAtual: false,
        eyebrow: "Nenhum plano ativo",
        titulo: "Pagamento pendente",
        subtitulo: nomePlano ? `Plano escolhido: ${nomePlano}` : null,
      };
    case "vencido": {
      const fim = selecao.acessoAte;
      const dias = fim ? diasCalendarioEntre(fim, agora) : null;
      const vencidoTxt =
        dias === null
          ? "Vencido"
          : dias === 1
            ? "Vencido há 1 dia"
            : `Vencido há ${dias} dias`;
      return {
        ehPlanoAtual: false,
        eyebrow: "Plano vencido",
        titulo: nomePlano ?? "Plano",
        subtitulo: vencidoTxt,
      };
    }
    case "acesso_provisorio":
    case "aguardando_pix":
    case "aguardando_confirmacao":
      return {
        ehPlanoAtual: false,
        eyebrow: "Plano escolhido",
        titulo: nomePlano ?? "Plano",
        subtitulo: null,
      };
    case "trial":
      return {
        ehPlanoAtual: false,
        eyebrow: "Plano atual",
        titulo: nomePlano ?? "Trial",
        subtitulo: null,
      };
    case "cancelado":
      return {
        ehPlanoAtual: false,
        eyebrow: "Assinatura cancelada",
        titulo: "Assinatura cancelada",
        subtitulo: null,
      };
    case "nenhum_plano":
    default:
      return {
        ehPlanoAtual: false,
        eyebrow: "Nenhum plano ativo",
        titulo: "Nenhum plano ativo",
        subtitulo: null,
      };
  }
}

/**
 * Texto do gate nas Unidades quando o acesso não está liberado.
 * Seguro em Client Components.
 */
export function mensagemBloqueioAcessoUnidade(
  modo:
    | "trial"
    | "ativo"
    | "acesso_provisorio"
    | "aguardando_pix"
    | "aguardando_confirmacao"
    | "recusado"
    | "cancelado_com_acesso"
    | "vencido"
    | "cancelado"
    | "nenhum_plano",
): string {
  switch (modo) {
    case "recusado":
      return "Refaça o checkout para acessar";
    case "vencido":
      return "Renove seu plano para acessar";
    case "cancelado":
      return "Escolha um plano para voltar a usar";
    case "nenhum_plano":
      return "Escolha um plano para começar";
    case "aguardando_pix":
    case "aguardando_confirmacao":
      return "Aguarde a confirmação do pagamento para acessar";
    case "trial":
      return "Assine um plano para acessar";
    default:
      return "Renove seu plano para acessar";
  }
}

/** Badge canônico — seguro em Client Components. Só “Ativo” com modo ativo. */
export function badgeModoPlano(
  modo:
    | "trial"
    | "ativo"
    | "acesso_provisorio"
    | "aguardando_pix"
    | "aguardando_confirmacao"
    | "recusado"
    | "cancelado_com_acesso"
    | "vencido"
    | "cancelado"
    | "nenhum_plano",
): string {
  switch (modo) {
    case "acesso_provisorio":
      return "Processando pagamento";
    case "ativo":
      return "Ativo";
    case "recusado":
      return "Pagamento recusado";
    case "aguardando_pix":
      return "Aguardando pagamento";
    case "aguardando_confirmacao":
      return "Aguardando confirmação";
    case "cancelado_com_acesso":
      return "Cancelado";
    case "vencido":
      return "Vencido";
    case "cancelado":
      return "Cancelado";
    case "nenhum_plano":
      return "Sem plano";
    case "trial":
      return "Trial";
  }
}

export type SnapshotAcessoProvisorio = {
  status: string;
  mpStatus?: string | null;
  mpPreapprovalId?: string | null;
  mpPaymentId?: string | null;
  acessoProvisorioIniciadoEm?: Date | null;
  acessoProvisorioAte?: Date | null;
};

function normalizar(s?: string | null): string {
  return (s ?? "").trim().toLowerCase();
}

/** PreApproval / tentativa cancelada — terminal, nunca reativar. */
export function processoCanceladoTerminal(mpStatus?: string | null): boolean {
  const s = normalizar(mpStatus);
  return s === "cancelled" || s === "canceled";
}

/** Recusa terminal (não recycling). */
export function processoRecusadoTerminal(mpStatus?: string | null): boolean {
  if (cobraEmRetry(mpStatus)) return false;
  return (
    mpStatusRejeicaoDefinitiva(mpStatus) || cobraRecusada(mpStatus)
  );
}

export function processoTerminalSemAcessoProvisorio(
  mpStatus?: string | null,
): boolean {
  return (
    processoCanceladoTerminal(mpStatus) || processoRecusadoTerminal(mpStatus)
  );
}

/** Teto de aberturas de provisório (cartão) por conta por mês calendário. */
export const ACESSO_PROVISORIO_TENTATIVAS_MES = 10;

/** Franquia mensal da conta (tentativas por mês calendário em America/Sao_Paulo). */
export type FranquiaAcessoProvisorio = {
  franquiaMes: string | null;
  tentativasNoMes: number;
};

/** Chave YYYY-MM do mês calendário em America/Sao_Paulo. */
export function chaveMesFranquia(agora: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(agora);
  const y = parts.find((p) => p.type === "year")?.value ?? "0000";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${y}-${m}`;
}

/**
 * Tentativas já consumidas no mês atual (0 se mês diferente / sem franquia).
 * Reset automático em mês novo (America/Sao_Paulo).
 */
export function tentativasEfetivasNoMes(
  franquia: FranquiaAcessoProvisorio,
  agora: Date = new Date(),
): number {
  const mes = chaveMesFranquia(agora);
  if (!franquia.franquiaMes || franquia.franquiaMes !== mes) {
    return 0;
  }
  return Math.max(0, franquia.tentativasNoMes);
}

/** Tentativas restantes da franquia no mês atual. */
export function tentativasRestantesFranquiaProvisoria(
  franquia: FranquiaAcessoProvisorio,
  agora: Date = new Date(),
): number {
  return Math.max(
    0,
    ACESSO_PROVISORIO_TENTATIVAS_MES - tentativasEfetivasNoMes(franquia, agora),
  );
}

/**
 * Calcula janela provisória (duração fixa 2h) se a franquia de tentativas permitir.
 * - Não estende janela ainda vigente nesta subscription.
 * - Mês novo → contador efetivo 0; mesmo mês → respeita o teto de 10.
 * - Retorna null se franquia esgotada / janela já ativa ou pendente de reconciliação.
 * Consumo (+1 tentativa) ocorre ao GRAVAR `acessoProvisorioAte` no server.
 */
export function calcularAcessoProvisorioSeVazio(
  atual: Pick<
    SnapshotAcessoProvisorio,
    "acessoProvisorioIniciadoEm" | "acessoProvisorioAte"
  >,
  agora: Date = new Date(),
  opts?: {
    franquia?: FranquiaAcessoProvisorio;
  },
): { iniciadoEm: Date; ate: Date } | null {
  // Janela ainda vigente — não estende.
  if (
    atual.acessoProvisorioAte &&
    atual.acessoProvisorioAte.getTime() > agora.getTime()
  ) {
    return null;
  }
  // Ate preenchido (expirado, ainda não limpo) — espera reconciliação.
  if (atual.acessoProvisorioAte) {
    return null;
  }

  if (
    opts?.franquia &&
    tentativasRestantesFranquiaProvisoria(opts.franquia, agora) <= 0
  ) {
    return null;
  }

  return {
    iniciadoEm: agora,
    ate: new Date(agora.getTime() + ACESSO_PROVISORIO_MS),
  };
}

/** Remove só o prazo vigente. Franquia de tentativas já foi consumida na abertura. */
export function dadosLimparAcessoProvisorio(): {
  acessoProvisorioAte: null;
} {
  return {
    acessoProvisorioAte: null,
  };
}

/**
 * Acesso provisório vigente:
 * - PreApproval authorized (mpStatus);
 * - aguarda 1ª confirmação (não accredited);
 * - prazo ainda válido;
 * - processo não cancelled/rejected.
 *
 * ATIVA sem accredited ainda pode ser provisória (contaminação / race) —
 * NÃO tratar ATIVA cegamente como “já pago”.
 */
export function acessoProvisorioVigente(
  snap: SnapshotAcessoProvisorio,
  agora: Date = new Date(),
): boolean {
  const status = String(snap.status);
  if (status === "CANCELADA") return false;
  if (processoTerminalSemAcessoProvisorio(snap.mpStatus)) return false;

  const mp = normalizar(snap.mpStatus);
  // Pagamento já acreditado — provisório não se aplica.
  if (mp === "accredited") return false;
  // ATIVA só bloqueia provisório quando já acreditada (acima) ou em recycling pós-pago.
  if (status === "ATIVA" && cobraEmRetry(snap.mpStatus)) return false;

  // Precisa ter PreApproval e estar authorized (ou ainda sem detalhe de payment).
  if (!snap.mpPreapprovalId?.trim()) return false;
  if (mp && mp !== "authorized" && !cobraEmRetry(mp)) {
    // pending/in_process da 1ª cobrança ainda conta como aguardando confirmação
    // se a janela provisória foi aberta no authorized.
    const emAnalise =
      mp === "pending" ||
      mp === "in_process" ||
      mp === "pending_review_manual" ||
      mp === "approved";
    if (!emAnalise) return false;
  }

  const ate = snap.acessoProvisorioAte;
  if (!ate) return false;
  return ate.getTime() > agora.getTime();
}

/** Prazo expirou e ainda há campos preenchidos (precisa reconciliar uma vez). */
export function acessoProvisorioExpiradoPendenteReconciliacao(
  snap: SnapshotAcessoProvisorio,
  agora: Date = new Date(),
): boolean {
  if (!snap.acessoProvisorioAte) return false;
  if (snap.acessoProvisorioAte.getTime() > agora.getTime()) return false;
  if (normalizar(snap.mpStatus) === "accredited") return false;
  // ATIVA + accredited já retornou acima; ATIVA contaminada (authorized) ainda reconcilia.
  if (
    String(snap.status) === "ATIVA" &&
    cobraEmRetry(snap.mpStatus)
  ) {
    return false;
  }
  return true;
}

/**
 * Subscription cancelada não recebe IDs de nova tentativa.
 * PreApproval cancelled nunca volta a authorized nesta linha.
 * Já accredited: caller pode atualizar datas/IDs, mas NÃO deve rebaixar mpStatus
 * (ver handleSubscriptionPreapproval — Bug 3).
 */
export function subscriptionAceitaAtualizacaoPreapproval(
  snap: Pick<SnapshotAcessoProvisorio, "status" | "mpStatus">,
): boolean {
  if (String(snap.status) === "CANCELADA") return false;
  if (processoCanceladoTerminal(snap.mpStatus)) return false;
  return true;
}

/** True se update de Preapproval NÃO deve sobrescrever mpStatus (prova de pagamento). */
export function preapprovalNaoDeveRebaixarMpStatus(
  mpStatus: string | null | undefined,
): boolean {
  return (mpStatus ?? "").toLowerCase() === "accredited";
}
