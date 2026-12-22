/**
 * Regras puras do processo financeiro (sem Prisma / sem HTTP).
 * Testáveis sem banco nem Mercado Pago.
 */

import { cobraEmRetry, cobraRecusada } from "@/lib/mp-cobranca-status";
import { CLAIM_ORFAO_IDADE_MINUTOS } from "@/lib/processo-financeiro/constants";

export type ProcessoStatusSub = "ATIVA" | "CANCELADA" | "VENCIDA" | "PENDENTE";

export type SnapshotProcesso = {
  subscriptionStatus: ProcessoStatusSub;
  mpStatus?: string | null;
  mpPreferenceId?: string | null;
  mpPaymentId?: string | null;
  mpPreapprovalId?: string | null;
  claimStatus?: "ABERTO" | "CONCLUIDO" | "FALHOU" | "CANCELADO" | null;
};

/** Status MP que encerram o processo (novo checkout permitido). */
const ENCERRADOS_MP = new Set([
  "cancelled",
  "canceled",
  "rejected",
  "refunded",
  "charged_back",
  "finished",
]);

/** Status MP ainda em voo (não liberar claim; não criar outro). */
const EM_VOO_MP = new Set([
  "pending",
  "in_process",
  "pending_review_manual",
  "pending_contingency",
  "pending_waiting_payment",
  "authorized",
  "approved", // payment aprovado aguardando accredited / webhook
]);

function normalizar(s?: string | null): string {
  return (s ?? "").trim().toLowerCase();
}

/** Recusa (rejected / cc_rejected_*) também encerra — não reutilizar a linha. */
function mpStatusTerminalLocal(mpStatus?: string | null): boolean {
  const s = normalizar(mpStatus);
  if (!s) return false;
  if (ENCERRADOS_MP.has(s)) return true;
  return cobraRecusada(s);
}

/** Recycling (e equivalentes) bloqueia novo processo. */
export function recyclingBloqueiaNovoProcesso(mpStatus?: string | null): boolean {
  return cobraEmRetry(mpStatus);
}

/** PreApproval cancelled não conta como processo aberto. */
export function preapprovalCancelledLibera(
  preapprovalStatus?: string | null,
): boolean {
  const s = normalizar(preapprovalStatus);
  return s === "cancelled" || s === "canceled";
}

/**
 * Indica se ainda há processo financeiro aberto para a conta
 * (com base no snapshot local — sem chamar MP).
 */
export function processoAindaAberto(snap: SnapshotProcesso): boolean {
  if (snap.claimStatus === "ABERTO") {
    // Claim aberto: só libera se subscription já encerrou de forma definitiva
    // e não estiver em recycling.
    if (recyclingBloqueiaNovoProcesso(snap.mpStatus)) return true;
    if (snap.subscriptionStatus === "PENDENTE") return true;
    if (
      snap.subscriptionStatus === "CANCELADA" ||
      snap.subscriptionStatus === "VENCIDA"
    ) {
      return false;
    }
    // ATIVA = processo concluído com sucesso
    if (snap.subscriptionStatus === "ATIVA") return false;
    return true;
  }

  if (recyclingBloqueiaNovoProcesso(snap.mpStatus)) return true;

  if (snap.subscriptionStatus !== "PENDENTE") return false;

  if (mpStatusTerminalLocal(snap.mpStatus)) return false;

  // PENDENTE com preference/payment/preapproval ainda conta como aberto.
  const mp = normalizar(snap.mpStatus);
  return Boolean(
    snap.mpPreferenceId || snap.mpPaymentId || snap.mpPreapprovalId || !mp,
  );
}

/** PENDENTE reutilizável: devolver existente, não cancelar/recriar. */
export function pendenteReutilizavel(snap: SnapshotProcesso): boolean {
  if (snap.subscriptionStatus !== "PENDENTE") return false;
  if (recyclingBloqueiaNovoProcesso(snap.mpStatus)) return false;
  // Recusada / cancelada no MP → nova Subscription (histórico preserva a tentativa).
  if (mpStatusTerminalLocal(snap.mpStatus)) return false;
  return Boolean(snap.mpPreferenceId);
}

/** Após timeout: se já tem mpPaymentId, reconciliar — nunca create de novo. */
export function deveReconciliarPayment(snap: {
  mpPaymentId?: string | null;
}): boolean {
  return Boolean(snap.mpPaymentId?.trim());
}

/** Cancelled / falhou / concluído → nova tentativa permitida. */
export function claimPermiteNovaTentativa(
  claimStatus?: SnapshotProcesso["claimStatus"],
): boolean {
  if (!claimStatus || claimStatus === "ABERTO") return false;
  return (
    claimStatus === "CANCELADO" ||
    claimStatus === "FALHOU" ||
    claimStatus === "CONCLUIDO"
  );
}

export function mpStatusEncerrado(mpStatus?: string | null): boolean {
  return mpStatusTerminalLocal(mpStatus);
}

/**
 * Gatilho de idade para liberar claim **sem** recurso cobrável no MP
 * (`liberarSemRecursoMp`). Nunca encerra sozinho.
 *
 * Claims com payment/preapproval reconciliam via GET sempre — este limiar
 * não os atrasa.
 */
export function claimElegivelChecagemOrfao(
  iniciadoEm: Date | string,
  agora: Date = new Date(),
  idadeMinutos: number = CLAIM_ORFAO_IDADE_MINUTOS,
): boolean {
  const inicio =
    typeof iniciadoEm === "string" ? new Date(iniciadoEm) : iniciadoEm;
  if (Number.isNaN(inicio.getTime())) return false;
  const limiarMs = Math.max(0, idadeMinutos) * 60_000;
  return agora.getTime() - inicio.getTime() >= limiarMs;
}

export function mpStatusEmVoo(mpStatus?: string | null): boolean {
  const s = normalizar(mpStatus);
  if (!s) return false;
  if (recyclingBloqueiaNovoProcesso(s)) return true;
  return EM_VOO_MP.has(s);
}

/** Chave estável de idempotência por tentativa de payment da subscription. */
export function chaveIdempotenciaPayment(subscriptionId: string): string {
  return `pay:${subscriptionId}`;
}

/** Chave de operação do checkout (preference) por conta. */
export function chaveOperacaoPreference(accountId: string): string {
  return `pref:${accountId}`;
}

/** Chave de operação PreApproval por conta. */
export function chaveOperacaoPreapproval(accountId: string): string {
  return `preapproval:${accountId}`;
}

/**
 * REGRA: authorized existente → UPDATE; senão CREATE.
 * PreApproval cancelled não conta como vigente.
 */
export function decidirAcaoPreapproval(
  vigente: { id: string; status?: string | null } | null,
): "UPDATE" | "CREATE" {
  if (!vigente?.id) return "CREATE";
  if (preapprovalCancelledLibera(vigente.status)) return "CREATE";
  return "UPDATE";
}
