/**
 * Status duráveis do checkout (contrato do endpoint de status).
 * Estados transitórios (gerando_cobranca | verificando | falha_comunicacao)
 * existem só no cliente — o backend nunca os devolve.
 *
 * Fonte: PaymentAttempt (ou, no cartão sem attempt, a subscription DESTA sessão).
 * Nunca deriva de Account.status / estadoContaCanonico / assinatura anterior.
 *
 * Sem Prisma — seguro em Client Components.
 */

import {
  cobraRecusada,
  cobrancaConfirmadaComoPaga,
  pagamentoAcreditado,
} from "@/lib/mp-cobranca-status"

/** Estados DURÁVEIS — únicos que o endpoint de status pode devolver. */
export type StatusCheckoutDuravel =
  | "aguardando"
  | "identificado"
  | "ativado"
  | "expirado"
  | "recusado"

/** Estados TRANSITÓRIOS — só no cliente. */
export type StatusCheckoutTransitorio =
  | "gerando_cobranca"
  | "verificando"
  | "falha_comunicacao"

export type StatusCheckoutUi =
  | StatusCheckoutDuravel
  | StatusCheckoutTransitorio
  | "idle"

/** Observação somente leitura de um Payment no MP (sem gravar nada). */
export type ObservacaoPagamentoCheckout = {
  status?: string | null
  statusDetail?: string | null
  expiresAt?: string | null
}

/**
 * Entrada para normalizar o status da tentativa em curso.
 * Não inclui estado de conta / assinatura anterior.
 */
export type EntradaStatusCheckout = {
  /** Status da PaymentAttempt desta sessão (PENDENTE, ACREDITADO, …). */
  attemptStatus?: string | null
  /**
   * Fallback cartão/legado sem PaymentAttempt:
   * true só se a subscription DESTA sessão já tem mpStatus accredited.
   */
  subscriptionAcreditada?: boolean
  /** mpStatus local da tentativa ou da subscription desta sessão. */
  mpStatusLocal?: string | null
  observacao?: ObservacaoPagamentoCheckout | null
  agora?: Date
}

const TERMINAIS = new Set<StatusCheckoutDuravel>([
  "ativado",
  "recusado",
  "expirado",
])

export function statusCheckoutEhTerminal(
  status: StatusCheckoutDuravel,
): boolean {
  return TERMINAIS.has(status)
}

export function statusCheckoutDevePollar(
  status: StatusCheckoutDuravel,
): boolean {
  return status === "aguardando" || status === "identificado"
}

function normalizar(s?: string | null): string {
  return (s ?? "").trim().toLowerCase()
}

function pixExpirado(
  expiresAt: string | null | undefined,
  agora: Date,
): boolean {
  if (!expiresAt?.trim()) return false
  const t = new Date(expiresAt).getTime()
  if (Number.isNaN(t)) return false
  return t <= agora.getTime()
}

/**
 * Pagamento localizado e aprovado no provedor, ainda sem ativação da tentativa.
 * Nunca usa preapproval authorized como prova.
 */
function pagamentoIdentificado(
  obs: ObservacaoPagamentoCheckout | null | undefined,
  mpStatusLocal?: string | null,
): boolean {
  if (
    obs &&
    pagamentoAcreditado({
      status: obs.status,
      status_detail: obs.statusDetail,
    })
  ) {
    return true
  }
  const local = normalizar(obs?.status) || normalizar(mpStatusLocal)
  if (cobrancaConfirmadaComoPaga(local)) return true
  return false
}

function pagamentoRecusadoObs(
  obs: ObservacaoPagamentoCheckout | null | undefined,
  mpStatusLocal?: string | null,
): boolean {
  const status = normalizar(obs?.status) || normalizar(mpStatusLocal)
  if (!status) return false
  if (
    status === "rejected" ||
    status === "cancelled" ||
    status === "canceled"
  ) {
    return true
  }
  return cobraRecusada(status)
}

/**
 * Normaliza o status DURÁVEL do checkout a partir da tentativa em curso.
 * "ativado" só com PaymentAttempt ACREDITADO (ou subscription desta sessão
 * acreditada, no fallback de cartão sem attempt).
 */
export function normalizarStatusCheckout(
  entrada: EntradaStatusCheckout,
): StatusCheckoutDuravel {
  const agora = entrada.agora ?? new Date()
  const attempt = (entrada.attemptStatus ?? "").trim().toUpperCase()
  const { observacao, mpStatusLocal } = entrada

  if (attempt === "ACREDITADO" || entrada.subscriptionAcreditada) {
    return "ativado"
  }

  if (attempt === "RECUSADO" || attempt === "CANCELADO") {
    return "recusado"
  }

  if (attempt === "EXPIRADO") {
    return "expirado"
  }

  if (pagamentoRecusadoObs(observacao, mpStatusLocal)) {
    return "recusado"
  }

  const expiresAt = observacao?.expiresAt
  const statusMp = normalizar(observacao?.status) || normalizar(mpStatusLocal)
  const aindaPendente =
    !statusMp ||
    statusMp === "pending" ||
    statusMp === "in_process" ||
    statusMp === "pending_waiting_payment" ||
    statusMp === "pending_contingency" ||
    statusMp === "pending_review_manual" ||
    statusMp === "authorized"

  if (pixExpirado(expiresAt, agora) && aindaPendente) {
    return "expirado"
  }

  if (pagamentoIdentificado(observacao, mpStatusLocal)) {
    return "identificado"
  }

  return "aguardando"
}

export function copyStatusCheckout(
  status: StatusCheckoutUi,
  metodo: "cartao" | "pix" | null,
): { titulo: string; descricao: string } {
  switch (status) {
    case "idle":
      return {
        titulo: "Aguardando pagamento",
        descricao:
          metodo === "pix"
            ? "Sem fidelidade — você paga mês a mês"
            : metodo === "cartao"
              ? "Cancele quando quiser"
              : "Escolha a forma de pagamento para continuar.",
      }
    case "gerando_cobranca":
      return {
        titulo: "Gerando cobrança…",
        descricao: "Estamos preparando seu pagamento com segurança.",
      }
    case "verificando":
      return {
        titulo: "Verificando pagamento…",
        descricao: "Consultando o status da sua cobrança.",
      }
    case "falha_comunicacao":
      return {
        titulo: "Não foi possível consultar agora",
        descricao:
          "Não conseguimos falar com o servidor. Tentaremos de novo em instantes — isso não significa que o pagamento falhou.",
      }
    case "aguardando":
      return {
        titulo: "Aguardando pagamento",
        descricao:
          metodo === "pix"
            ? "Assim que o Pix for pago, confirmamos automaticamente."
            : "Estamos aguardando a confirmação do cartão.",
      }
    case "identificado":
      return {
        titulo: "Pagamento identificado",
        descricao: "Localizamos seu pagamento. Liberando o acesso…",
      }
    case "ativado":
      return {
        titulo: "Plano ativado",
        descricao: "Tudo certo — sua assinatura já está liberada.",
      }
    case "expirado":
      return {
        titulo: "Pix expirado",
        descricao:
          "Este código não é mais válido. Gere um novo Pix para continuar.",
      }
    case "recusado":
      return {
        titulo: "Pagamento recusado",
        descricao:
          "Não foi possível concluir. Você pode tentar outra forma de pagamento.",
      }
  }
}

/** Intervalo base de polling (4s). Backoff em erro de rede. */
export const CHECKOUT_POLL_INTERVALO_MS = 4_000
export const CHECKOUT_POLL_BACKOFF_INICIAL_MS = 4_000
export const CHECKOUT_POLL_BACKOFF_MAX_MS = 30_000

export function proximoBackoffPoll(atualMs: number): number {
  return Math.min(
    CHECKOUT_POLL_BACKOFF_MAX_MS,
    Math.max(CHECKOUT_POLL_BACKOFF_INICIAL_MS, atualMs) * 2,
  )
}
