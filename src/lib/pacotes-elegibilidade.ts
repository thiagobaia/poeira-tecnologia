/**
 * Elegibilidade para compra de pacotes recorrentes.
 * Regras puras de decisão — pode usar enums Prisma (somente server / testes).
 *
 * Fonte única: Account ATIVO + Subscription comercial ATIVA.
 * Não exige PreApproval nem mpStatus accredited (Pix de pacote avulso
 * não deve invalidar a elegibilidade do plano vigente).
 * Nunca confiar só no cadeado da UI.
 */

import { AccountStatus, SubscriptionStatus } from "@/generated/prisma/client";
import { ehPlanoTrialNome, type SubscriptionAcesso } from "@/lib/assinatura-acesso";
import { cobraEmRetry } from "@/lib/mp-cobranca-status";
import type { ElegibilidadePacotes } from "@/lib/pacotes-elegibilidade-ui";

export {
  juntarNomesPlanos,
  MSG_PACOTES_BLOQUEADOS,
  MSG_PACOTES_INDISPONIVEIS_GENERICA,
  PACOTES_INDISPONIVEIS_PARA_CONTA,
  textoDominioIncluidoNosPlanos,
  type ElegibilidadePacotes,
  type MotivoPacotesBloqueados,
} from "@/lib/pacotes-elegibilidade-ui";

function normalizar(s?: string | null): string {
  return (s ?? "").trim().toLowerCase();
}

/** PreApproval recorrente ligado e não cancelado no snapshot local. */
export function preapprovalRecorrenteVigente(
  sub: Pick<SubscriptionAcesso, "mpPreapprovalId" | "mpStatus">,
): boolean {
  if (!sub.mpPreapprovalId?.trim()) return false;
  const mp = normalizar(sub.mpStatus);
  if (mp === "cancelled" || mp === "canceled") return false;
  return true;
}

/**
 * Estados de cobrança que ainda não são pagamento acreditado
 * (1ª confirmação, recycling, análise, etc.).
 */
export function cobrancaAindaEmConfirmacao(mpStatus?: string | null): boolean {
  const mp = normalizar(mpStatus);
  if (!mp) return false;
  if (mp === "accredited") return false;
  if (cobraEmRetry(mp)) return true;
  return (
    mp === "authorized" ||
    mp === "pending" ||
    mp === "in_process" ||
    mp === "pending_review_manual" ||
    mp === "pending_contingency" ||
    mp === "pending_waiting_payment" ||
    mp === "approved" ||
    mp === "recycling" ||
    mp === "waiting_for_gateway" ||
    mp === "waiting for gateway"
  );
}

function temAssinaturaComercialAtiva(
  subscriptions: SubscriptionAcesso[],
): boolean {
  return subscriptions.some(
    (s) =>
      s.status === SubscriptionStatus.ATIVA && !ehPlanoTrialNome(s.plan.nome),
  );
}

/**
 * Decisão pura: a conta pode comprar pacotes recorrentes?
 *
 * Regra única (fail-closed fora disso):
 * 1. Account ATIVO + Subscription comercial ATIVA → elegível
 * 2. Caso contrário → bloqueado (trial / vencida / sem plano)
 *
 * Não exige PreApproval nem `mpStatus === "accredited"`: cobrança avulsa
 * de pacote (Pix) não invalida um plano já ativo.
 */
export function avaliarElegibilidadePacotes(
  accountStatus: AccountStatus | string,
  subscriptions: SubscriptionAcesso[],
  _agora: Date = new Date(),
): ElegibilidadePacotes {
  const status = String(accountStatus);

  if (status === AccountStatus.TRIAL) {
    return { elegivel: false, motivo: "trial" };
  }

  if (status === AccountStatus.VENCIDO) {
    return { elegivel: false, motivo: "vencida" };
  }

  if (status === AccountStatus.ATIVO && temAssinaturaComercialAtiva(subscriptions)) {
    return { elegivel: true, motivo: null };
  }

  const trialAtiva = subscriptions.some(
    (s) =>
      s.status === SubscriptionStatus.ATIVA && ehPlanoTrialNome(s.plan.nome),
  );
  if (trialAtiva && status !== AccountStatus.CANCELADO) {
    return { elegivel: false, motivo: "trial" };
  }

  return { elegivel: false, motivo: "cancelada_ou_sem_plano" };
}

export function contaPodeComprarPacotes(
  accountStatus: AccountStatus | string,
  subscriptions: SubscriptionAcesso[],
  agora: Date = new Date(),
): boolean {
  return avaliarElegibilidadePacotes(accountStatus, subscriptions, agora)
    .elegivel;
}
