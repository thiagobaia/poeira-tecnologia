/**
 * Apresentação de billing — “última ação do cliente pinta a tela”.
 *
 * Independente de `estadoContaCanonico` (que continua sendo a fonte de
 * verdade para acesso: temAcessoGeral / temAcessoDominio).
 *
 * Precedência:
 * 1. tentativa em curso
 * 2. plano ativo pago
 * 3. trial vigente (sem falha de pagamento recente)
 * 4. cancelado com acesso (cancelamento voluntário de plano pago)
 * 5. tentativa falhou com acesso restante
 * 6. sem plano
 *
 * Nota: PaymentAttemptStatus não tem EM_ANALISE — em curso = PENDENTE
 * (inclui Pix aguardando e cartão em análise via mpStatus).
 */

import {
  ehPlanoTrialNome,
  encontrarAssinaturaAtivaPaga,
  encontrarUltimaAssinaturaAcreditadaEncerrada,
  fimPeriodoPago,
  periodoPagoAindaVigente,
  type SubscriptionAcesso,
} from "@/lib/assinatura-acesso";

/** Janela em que PaymentAttempt PENDENTE ainda é “em curso”. */
export const JANELA_TENTATIVA_EM_CURSO_MS = 24 * 60 * 60 * 1000;

export type ContaParaApresentacaoBilling = {
  status: string;
  trialExpiraEm: Date | null;
};

export type PaymentAttemptParaApresentacao = {
  id: string;
  subscriptionId: string;
  status: "PENDENTE" | "ACREDITADO" | "EXPIRADO" | "RECUSADO" | "CANCELADO";
  motivo: "ASSINATURA" | "UPGRADE" | "RENOVACAO" | "PACOTE";
  metodoPagamento: "CARTAO" | "PIX" | "BOLETO";
  criadaEm: Date;
  atualizadaEm?: Date | null;
  mpStatus?: string | null;
  mpStatusDetail?: string | null;
  valor?: number | null;
  expiraEm?: Date | null;
  pixQrCode?: string | null;
  pixQrCodeBase64?: string | null;
  pixTicketUrl?: string | null;
};

/** Resumo do plano cancelado — só o necessário para a UI. */
export type PlanoAnteriorApresentacao = {
  id: string;
  nome: string;
};

export type ApresentacaoBilling =
  | {
      modo: "tentativa_em_curso";
      attempt: PaymentAttemptParaApresentacao;
    }
  | {
      modo: "plano_ativo";
      subscription: SubscriptionAcesso;
      downgradeAgendado: boolean;
      trocaMetodoAgendada: boolean;
    }
  | {
      modo: "trial";
      diasRestantes: number;
      trialExpiraEm: Date;
    }
  | {
      modo: "cancelado_com_acesso";
      acessoAte: Date;
      planoAnterior: PlanoAnteriorApresentacao;
      diasRestantes: number;
    }
  | {
      modo: "tentativa_falhou_com_acesso";
      motivo: string;
      acessoAte: Date;
      contexto: "trial" | "plano";
      planoNome: string | null;
      diasRestantes: number;
    }
  | { modo: "sem_plano" };

/** Versão serializável (ISO) para Client Components. */
export type ApresentacaoBillingUi =
  | {
      modo: "tentativa_em_curso";
      attempt: {
        id: string;
        subscriptionId: string;
        status: PaymentAttemptParaApresentacao["status"];
        motivo: PaymentAttemptParaApresentacao["motivo"];
        metodoPagamento: PaymentAttemptParaApresentacao["metodoPagamento"];
        criadaEm: string;
        mpStatus: string | null;
        mpStatusDetail: string | null;
        valor: number | null;
        expiraEm: string | null;
        pixQrCode: string | null;
        pixQrCodeBase64: string | null;
        pixTicketUrl: string | null;
      };
    }
  | {
      modo: "plano_ativo";
      subscriptionId: string;
      downgradeAgendado: boolean;
      trocaMetodoAgendada: boolean;
    }
  | {
      modo: "trial";
      diasRestantes: number;
      trialExpiraEm: string;
    }
  | {
      modo: "cancelado_com_acesso";
      acessoAte: string;
      planoAnterior: PlanoAnteriorApresentacao;
      diasRestantes: number;
    }
  | {
      modo: "tentativa_falhou_com_acesso";
      motivo: string;
      acessoAte: string;
      contexto: "trial" | "plano";
      planoNome: string | null;
      diasRestantes: number;
    }
  | { modo: "sem_plano" };

function calcularDiasRestantes(ate: Date, agora: Date): number {
  const diff = ate.getTime() - agora.getTime();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function trialVigente(
  conta: ContaParaApresentacaoBilling,
  agora: Date,
): boolean {
  return (
    conta.trialExpiraEm !== null &&
    conta.trialExpiraEm.getTime() > agora.getTime()
  );
}

function motivoAceitoEmCurso(
  motivo: PaymentAttemptParaApresentacao["motivo"],
): boolean {
  return motivo === "ASSINATURA" || motivo === "UPGRADE";
}

/**
 * Tentativa em curso: PENDENTE criada nas últimas 24h (ASSINATURA/UPGRADE).
 * Pix expirado (expiraEm passado) não conta — cai para falha/sem plano.
 */
export function encontrarTentativaEmCurso(
  attempts: PaymentAttemptParaApresentacao[],
  agora: Date = new Date(),
): PaymentAttemptParaApresentacao | null {
  const limite = agora.getTime() - JANELA_TENTATIVA_EM_CURSO_MS;
  const candidatas = attempts
    .filter((a) => {
      if (a.status !== "PENDENTE") return false;
      if (!motivoAceitoEmCurso(a.motivo)) return false;
      if (a.criadaEm.getTime() < limite) return false;
      if (a.expiraEm && a.expiraEm.getTime() <= agora.getTime()) return false;
      return true;
    })
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime());
  return candidatas[0] ?? null;
}

const STATUS_FALHA_TERMINAL = new Set([
  "EXPIRADO",
  "RECUSADO",
  "CANCELADO",
]);

export function motivoCurtoFalhaTentativa(
  attempt: Pick<
    PaymentAttemptParaApresentacao,
    "status" | "mpStatusDetail" | "metodoPagamento"
  >,
): string {
  const detail = (attempt.mpStatusDetail ?? "").trim().toLowerCase();
  if (attempt.status === "EXPIRADO") {
    return attempt.metodoPagamento === "PIX" || attempt.metodoPagamento === "BOLETO"
      ? "Pix expirado"
      : "tentativa expirada";
  }
  if (detail.includes("insufficient_amount")) return "saldo insuficiente";
  if (detail.includes("bad_filled") || detail.includes("invalid")) {
    return "dados do cartão incorretos";
  }
  if (detail.includes("high_risk") || detail.includes("blacklist")) {
    return "pagamento não autorizado";
  }
  if (attempt.status === "CANCELADO") return "pagamento cancelado";
  if (attempt.status === "RECUSADO" || detail.includes("rejected")) {
    return "pagamento recusado";
  }
  return "não foi possível confirmar o pagamento";
}

function encontrarUltimaTentativaFalhou(
  attempts: PaymentAttemptParaApresentacao[],
): PaymentAttemptParaApresentacao | null {
  const falhas = attempts
    .filter(
      (a) =>
        STATUS_FALHA_TERMINAL.has(a.status) &&
        motivoAceitoEmCurso(a.motivo),
    )
    .sort((a, b) => {
      const ta = (a.atualizadaEm ?? a.criadaEm).getTime();
      const tb = (b.atualizadaEm ?? b.criadaEm).getTime();
      return tb - ta;
    });
  return falhas[0] ?? null;
}

/**
 * Cancelamento voluntário de plano pago com período restante.
 * Exige subscription CANCELADA + accredited + período futuro
 * (só é possível partindo de plano ATIVO pago).
 */
function encontrarCanceladoComAcessoRestante(
  subscriptions: SubscriptionAcesso[],
  agora: Date,
): { sub: SubscriptionAcesso; acessoAte: Date } | null {
  const cancelada = encontrarUltimaAssinaturaAcreditadaEncerrada(subscriptions);
  if (!cancelada) return null;
  if (!periodoPagoAindaVigente(cancelada, agora)) return null;
  const acessoAte = fimPeriodoPago(cancelada);
  if (!acessoAte) return null;
  const nome = cancelada.plan.nome?.trim() ?? "";
  if (!nome || ehPlanoTrialNome(nome)) return null;
  return { sub: cancelada, acessoAte };
}

/**
 * Deriva o modo de apresentação da UI a partir da última ação do cliente.
 * Não altera regras de acesso — só o que a tela mostra.
 */
export function derivarApresentacaoBilling(
  account: ContaParaApresentacaoBilling,
  subscriptions: SubscriptionAcesso[],
  paymentAttempts: PaymentAttemptParaApresentacao[],
  agora: Date = new Date(),
): ApresentacaoBilling {
  // 1. Tentativa em curso
  const emCurso = encontrarTentativaEmCurso(paymentAttempts, agora);
  if (emCurso) {
    return { modo: "tentativa_em_curso", attempt: emCurso };
  }

  // 2. Plano ativo pago
  const ativa = encontrarAssinaturaAtivaPaga(subscriptions);
  if (ativa) {
    return {
      modo: "plano_ativo",
      subscription: ativa,
      downgradeAgendado: Boolean(ativa.proximoPlanoId),
      trocaMetodoAgendada: Boolean(ativa.trocaMetodoAgendadaPara),
    };
  }

  const falha = encontrarUltimaTentativaFalhou(paymentAttempts);
  const temTrial = trialVigente(account, agora);
  const cancelado = encontrarCanceladoComAcessoRestante(subscriptions, agora);

  // 3. Trial vigente — se a última ação foi falha de pagamento, o modo 5
  //    comunica melhor (trial puro sem falha recente).
  if (temTrial && account.trialExpiraEm && !falha) {
    return {
      modo: "trial",
      diasRestantes: calcularDiasRestantes(account.trialExpiraEm, agora),
      trialExpiraEm: account.trialExpiraEm,
    };
  }

  // 4. Cancelamento voluntário com acesso restante
  if (cancelado) {
    return {
      modo: "cancelado_com_acesso",
      acessoAte: cancelado.acessoAte,
      planoAnterior: {
        id: cancelado.sub.plan.id,
        nome: cancelado.sub.plan.nome.trim(),
      },
      diasRestantes: calcularDiasRestantes(cancelado.acessoAte, agora),
    };
  }

  // 5. Tentativa falhou + ainda tem acesso (trial — cancelado já saiu no 4)
  if (falha && temTrial && account.trialExpiraEm) {
    return {
      modo: "tentativa_falhou_com_acesso",
      motivo: motivoCurtoFalhaTentativa(falha),
      acessoAte: account.trialExpiraEm,
      contexto: "trial",
      planoNome: null,
      diasRestantes: calcularDiasRestantes(account.trialExpiraEm, agora),
    };
  }

  // 6. Sem plano
  return { modo: "sem_plano" };
}

export function serializarApresentacaoBilling(
  apres: ApresentacaoBilling,
): ApresentacaoBillingUi {
  switch (apres.modo) {
    case "tentativa_em_curso":
      return {
        modo: "tentativa_em_curso",
        attempt: {
          id: apres.attempt.id,
          subscriptionId: apres.attempt.subscriptionId,
          status: apres.attempt.status,
          motivo: apres.attempt.motivo,
          metodoPagamento: apres.attempt.metodoPagamento,
          criadaEm: apres.attempt.criadaEm.toISOString(),
          mpStatus: apres.attempt.mpStatus ?? null,
          mpStatusDetail: apres.attempt.mpStatusDetail ?? null,
          valor: apres.attempt.valor ?? null,
          expiraEm: apres.attempt.expiraEm?.toISOString() ?? null,
          pixQrCode: apres.attempt.pixQrCode ?? null,
          pixQrCodeBase64: apres.attempt.pixQrCodeBase64 ?? null,
          pixTicketUrl: apres.attempt.pixTicketUrl ?? null,
        },
      };
    case "plano_ativo":
      return {
        modo: "plano_ativo",
        subscriptionId: apres.subscription.id,
        downgradeAgendado: apres.downgradeAgendado,
        trocaMetodoAgendada: apres.trocaMetodoAgendada,
      };
    case "trial":
      return {
        modo: "trial",
        diasRestantes: apres.diasRestantes,
        trialExpiraEm: apres.trialExpiraEm.toISOString(),
      };
    case "cancelado_com_acesso":
      return {
        modo: "cancelado_com_acesso",
        acessoAte: apres.acessoAte.toISOString(),
        planoAnterior: apres.planoAnterior,
        diasRestantes: apres.diasRestantes,
      };
    case "tentativa_falhou_com_acesso":
      return {
        modo: "tentativa_falhou_com_acesso",
        motivo: apres.motivo,
        acessoAte: apres.acessoAte.toISOString(),
        contexto: apres.contexto,
        planoNome: apres.planoNome,
        diasRestantes: apres.diasRestantes,
      };
    case "sem_plano":
      return { modo: "sem_plano" };
  }
}
