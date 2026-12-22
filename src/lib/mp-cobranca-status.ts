/**
 * Classificação de estados de cobrança (MP) para UI pt-BR.
 * Sem dependências de Prisma — seguro em Client Components.
 *
 * “Pago” só com prova de approved + accredited (no banco: mpStatus = accredited).
 * Nunca inferir pagamento confirmado só por Subscription.status = ATIVA.
 */

export type TomCobranca =
  | "pago"
  | "processando"
  | "confirmacao"
  | "retry"
  | "recusado"
  | "cancelado"
  | "estorno"
  | "nao_confirmado";

export type RotuloCobranca =
  | "Pago"
  | "Em processamento"
  | "Em confirmação"
  | "Tentativa em andamento"
  | "Recusado"
  | "Cancelado"
  | "Estornado"
  | "Não confirmado";

/** Estados de análise / pré-captura (helpers de acesso — não alterar regras). */
const ANALISE = new Set([
  "pending",
  "in_process",
  "pending_review_manual",
  "pending_contingency",
  "pending_waiting_payment",
  "authorized", // payment.status authorized (pré-captura)
]);

const RECYCLING = new Set(["recycling", "waiting_for_gateway", "waiting for gateway"]);

/** Prova de pagamento confirmado no banco (webhook grava status_detail accredited). */
const PAGO = new Set(["accredited"]);

const PENDING = new Set([
  "pending",
  "in_process",
  "pending_review_manual",
  "pending_contingency",
  "pending_waiting_payment",
  "approved", // approved sem accredited — ainda não confirmado
]);

const CANCELADO = new Set(["cancelled", "canceled"]);

const ESTORNO = new Set(["refunded", "charged_back"]);

function normalizar(mpStatus?: string | null): string {
  return (mpStatus ?? "").trim().toLowerCase();
}

/** Pagamento acreditado de fato (único gatilho de liberação de acesso). */
export function pagamentoAcreditado(payment: {
  status?: string | null;
  status_detail?: string | null;
}): boolean {
  const status = (payment.status ?? "").trim().toLowerCase();
  const detail = (payment.status_detail ?? "").trim().toLowerCase();
  return status === "approved" && detail === "accredited";
}

/**
 * Prova visual/persistida de pagamento confirmado.
 * No banco o webhook grava mpStatus = "accredited" após approved + accredited.
 */
export function cobrancaConfirmadaComoPaga(mpStatus?: string | null): boolean {
  return PAGO.has(normalizar(mpStatus));
}

export function ehValidacaoCartaoMp(payment: {
  operation_type?: string | null;
}): boolean {
  const op = (payment.operation_type ?? "").toLowerCase();
  return op === "card_validation" || op === "validation";
}

export function cobraEmRetry(mpStatus?: string | null): boolean {
  const s = normalizar(mpStatus);
  return RECYCLING.has(s) || s === "recycling";
}

export function cobraEmAnalise(mpStatus?: string | null): boolean {
  const s = normalizar(mpStatus);
  return ANALISE.has(s) || s === "pending_review_manual" || s === "in_process";
}

export function cobraRecusada(mpStatus?: string | null): boolean {
  const s = normalizar(mpStatus);
  if (!s) return false;
  if (
    RECYCLING.has(s) ||
    PAGO.has(s) ||
    ANALISE.has(s) ||
    CANCELADO.has(s) ||
    ESTORNO.has(s) ||
    PENDING.has(s)
  ) {
    return false;
  }
  return (
    s === "rejected" ||
    s.startsWith("cc_rejected") ||
    s.startsWith("rejected_")
  );
}

/**
 * Recusa da 1ª cobrança de cartão (Payment API / authorized_payments).
 * `status` = rejected|cancelled; `status_detail` = cc_rejected_*.
 * PreApproval authorized sozinho NÃO entra aqui.
 */
export function cobrancaCartaoRecusada(
  status?: string | null,
  detail?: string | null,
): boolean {
  const s = normalizar(status);
  const d = normalizar(detail);
  if (
    s === "rejected" ||
    s === "cancelled" ||
    s === "canceled" ||
    cobraRecusada(s) ||
    mpStatusRejeicaoDefinitiva(s)
  ) {
    return true;
  }
  return Boolean(d) && (cobraRecusada(d) || mpStatusRejeicaoDefinitiva(d));
}

/** Preferência: status_detail (cc_rejected_*) > status do payment. */
export function mpStatusRecusaCobranca(
  status?: string | null,
  detail?: string | null,
): string {
  const d = (detail ?? "").trim();
  if (d) return d;
  const s = (status ?? "").trim();
  return s || "rejected";
}

export function classificarCobranca(opts: {
  subscriptionStatus: string;
  mpStatus?: string | null;
}): { rotulo: RotuloCobranca; tom: TomCobranca } {
  const mp = normalizar(opts.mpStatus);

  // 1. Única forma de “Pago”: prova accredited (approved + accredited no MP).
  if (cobrancaConfirmadaComoPaga(mp)) {
    return { rotulo: "Pago", tom: "pago" };
  }

  // 2. Recusa — prioriza sobre CANCELADA para o histórico mostrar Recusado.
  if (cobraRecusada(mp)) {
    return { rotulo: "Recusado", tom: "recusado" };
  }

  // 3. Estorno
  if (ESTORNO.has(mp)) {
    return { rotulo: "Estornado", tom: "estorno" };
  }

  // 4. Cancelado no MP ou subscription CANCELADA (tentativa encerrada).
  if (CANCELADO.has(mp) || opts.subscriptionStatus === "CANCELADA") {
    return { rotulo: "Cancelado", tom: "cancelado" };
  }

  // 5. Retentativa de gateway
  if (RECYCLING.has(mp)) {
    return { rotulo: "Tentativa em andamento", tom: "retry" };
  }

  // 6. Pendente / em processamento no MP
  if (PENDING.has(mp)) {
    return { rotulo: "Em processamento", tom: "processando" };
  }

  // 7. Authorized sem accredited — aguardando 1ª cobrança / confirmação
  if (mp === "authorized") {
    return { rotulo: "Em confirmação", tom: "confirmacao" };
  }

  // 8. Vazio / desconhecido — nunca inferir “Pago” por ATIVA
  return { rotulo: "Não confirmado", tom: "nao_confirmado" };
}

/** Status “final rejeitado” para a tela de confirmação (não inclui recycling). */
export function mpStatusRejeicaoDefinitiva(mpStatus?: string | null): boolean {
  const s = normalizar(mpStatus);
  if (!s) return false;
  if (RECYCLING.has(s)) return false;
  if (ANALISE.has(s) || PAGO.has(s)) return false;
  // PreApproval authorized / em processamento — ainda não é falha definitiva.
  if (s === "authorized") return false;
  return (
    s === "rejected" ||
    s === "cancelled" ||
    s === "canceled" ||
    s.startsWith("cc_rejected")
  );
}

/** Mensagens amigáveis dos status_detail mais comuns do MP (cartão). */
export function mensagemRecusaMp(statusDetail?: string | null): string {
  switch (statusDetail) {
    case "cc_rejected_call_for_authorize":
      return "O banco pediu autorização. Abra o app do cartão (ex.: Nubank), autorize a compra Poeira Tecnologia e tente de novo.";
    case "cc_rejected_high_risk":
      return "O Mercado Pago bloqueou por segurança (várias tentativas seguidas pesam nisso). Espere um pouco ou use outro cartão.";
    case "cc_rejected_insufficient_amount":
      return "Cartão sem limite/saldo suficiente.";
    case "cc_rejected_bad_filled_security_code":
      return "CVV incorreto. Confira o código de segurança e tente de novo.";
    case "cc_rejected_bad_filled_date":
      return "Data de validade incorreta.";
    case "cc_rejected_bad_filled_other":
    case "cc_rejected_bad_filled_card_number":
      return "Dados do cartão incorretos. Confira número e validade.";
    case "cc_rejected_card_disabled":
      return "Cartão desabilitado para compras online. Ative no app do banco.";
    case "cc_rejected_duplicated_payment":
      return "Pagamento duplicado. Aguarde alguns minutos antes de tentar de novo.";
    case "cc_rejected_max_attempts":
      return "Muitas tentativas com este cartão. Aguarde ou use outro.";
    case "cc_rejected_other_reason":
      return "O banco recusou sem detalhar o motivo. Tente outro cartão ou fale com o banco.";
    case "pending_review_manual":
      return "Pagamento em análise manual no Mercado Pago. Isso pode levar até 2 dias úteis.";
    case "recycling":
      return "Estamos tentando cobrar novamente. O Mercado Pago pode retentar em até cerca de 10 dias.";
    default:
      return statusDetail
        ? `Pagamento não aprovado (${statusDetail}).`
        : "Pagamento não aprovado.";
  }
}
