/**
 * Reconciliação server-only em torno de `estadoContaCanonico`.
 * - Sincroniza provisório expirado + status de conta
 * - DECISÃO 3: cancela PreApproval órfão quando estado = RECUSADO
 * Nunca importar em Client Components (Prisma / MP).
 */

import { PaymentAttemptMotivo, PaymentAttemptStatus, SubscriptionStatus } from "@/generated/prisma/client";
import {
  sincronizarAcessosProvisoriosDaConta,
  encerrarTentativaAposFalha,
} from "@/lib/acesso-provisorio-server";
import {
  carregarSubscriptionsAcesso,
  sincronizarStatusAposPeriodoPago,
} from "@/lib/assinatura-acesso-server";
import {
  encontrarAssinaturaRecusada,
  type SubscriptionAcesso,
} from "@/lib/assinatura-acesso";
import {
  CHARGEBACK_FLAGS_DIAS,
  estadoCanonicoParaModoExibicao,
  estadoContaCanonico,
  type ContaParaEstadoCanonico,
  type ContextoFlagsCanonico,
  type ResultadoEstadoContaCanonico,
} from "@/lib/estado-conta-canonico";
import { cancelarPreapprovalMp, preapproval } from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";

function preapprovalAindaVivo(status?: string | null): boolean {
  const s = (status ?? "").trim().toLowerCase();
  return s === "authorized" || s === "pending" || s === "paused";
}

/**
 * Pré-carrega sinais de flags que exigem query além de Subscription.
 * (PaymentAttempt UPGRADE aberto + chargeback recente.)
 */
export async function carregarContextoFlagsCanonico(
  accountId: string,
  agora: Date = new Date(),
): Promise<ContextoFlagsCanonico> {
  const limiarChargeback = new Date(
    agora.getTime() - CHARGEBACK_FLAGS_DIAS * 24 * 60 * 60 * 1000,
  );

  const [upgradeAberto, chargebackAttempt, chargebackSub] = await Promise.all([
    prisma.paymentAttempt.findFirst({
      where: {
        motivo: PaymentAttemptMotivo.UPGRADE,
        status: PaymentAttemptStatus.PENDENTE,
        subscription: { accountId },
      },
      select: { id: true },
    }),
    prisma.paymentAttempt.findFirst({
      where: {
        subscription: { accountId },
        mpStatus: { in: ["refunded", "charged_back"] },
        atualizadaEm: { gte: limiarChargeback },
      },
      select: { id: true },
    }),
    prisma.subscription.findFirst({
      where: {
        accountId,
        mpStatus: { in: ["refunded", "charged_back"] },
        OR: [
          { canceladaEm: { gte: limiarChargeback } },
          { criadaEm: { gte: limiarChargeback } },
        ],
      },
      select: { id: true },
    }),
  ]);

  return {
    upgradeAttemptAberto: Boolean(upgradeAberto),
    chargebackDetectado: Boolean(chargebackAttempt || chargebackSub),
  };
}

/**
 * DECISÃO 3: recusa definitiva + PreApproval vivo no MP → cancela no MP
 * e marca subscription CANCELADA. Só via reconciliação (GET), não a cada render.
 */
export async function cancelarPreapprovalOrfaoSeRecusado(opts: {
  accountId: string;
  subscriptions: SubscriptionAcesso[];
}): Promise<boolean> {
  const recusada = encontrarAssinaturaRecusada(opts.subscriptions);
  if (!recusada?.mpPreapprovalId?.trim()) return false;

  const preapprovalId = recusada.mpPreapprovalId.trim();
  let paStatus: string | null = null;

  try {
    const pa = await preapproval.get({ id: preapprovalId });
    paStatus = (pa.status ?? null) as string | null;
  } catch (err) {
    console.error(
      "[estado-conta] GET preapproval órfão falhou (RECUSADO)",
      { accountId: opts.accountId, preapprovalId, err },
    );
    return false;
  }

  if (!preapprovalAindaVivo(paStatus)) {
    // Já morto no MP — só garante CANCELADA local se ainda estiver aberta.
    if (recusada.status !== SubscriptionStatus.CANCELADA) {
      await encerrarTentativaAposFalha({
        accountId: opts.accountId,
        subscriptionId: recusada.id,
        mpStatus: recusada.mpStatus ?? "rejected",
        mpPaymentId: recusada.mpPaymentId,
        mpPreapprovalId: preapprovalId,
      });
    }
    return false;
  }

  try {
    await cancelarPreapprovalMp(preapprovalId);
  } catch (err) {
    console.error(
      "[estado-conta] cancelar PreApproval órfão falhou (RECUSADO)",
      { accountId: opts.accountId, preapprovalId, err },
    );
    return false;
  }

  await encerrarTentativaAposFalha({
    accountId: opts.accountId,
    subscriptionId: recusada.id,
    mpStatus: recusada.mpStatus ?? "rejected",
    mpPaymentId: recusada.mpPaymentId,
    mpPreapprovalId: preapprovalId,
  });

  console.log(
    "[estado-conta] PreApproval órfão cancelado após RECUSADO",
    { accountId: opts.accountId, subscriptionId: recusada.id, preapprovalId },
  );
  return true;
}

export type EstadoContaResolvido = {
  estado: ResultadoEstadoContaCanonico;
  modo: ReturnType<typeof estadoCanonicoParaModoExibicao>;
  conta: ContaParaEstadoCanonico & { id: string };
  subscriptions: SubscriptionAcesso[];
};

/**
 * Fonte única para painel / pós-checkout / proxy:
 * reconcilia provisório + status, aplica DECISÃO 3 se RECUSADO, retorna canônico.
 */
export async function resolverEstadoContaCanonico(
  accountId: string,
  agora: Date = new Date(),
): Promise<EstadoContaResolvido | null> {
  await sincronizarAcessosProvisoriosDaConta(accountId, agora);
  // Safety net: attempt cartão PENDENTE com expiraEm vencido (sem webhook).
  const { reconciliarTentativasCartaoExpiradas } = await import(
    "@/lib/reconcile-preapproval"
  );
  await reconciliarTentativasCartaoExpiradas({
    agora,
    accountId,
    limite: 5,
  });
  const accountStatus = await sincronizarStatusAposPeriodoPago(
    accountId,
    agora,
  );

  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: {
      id: true,
      status: true,
      trialExpiraEm: true,
    },
  });
  if (!account) return null;

  // Status pode ter sido sincronizado acima.
  account.status = accountStatus;

  let subscriptions = await carregarSubscriptionsAcesso(accountId);
  const flagsCtx = await carregarContextoFlagsCanonico(accountId, agora);
  let estado = estadoContaCanonico(
    { status: account.status, trialExpiraEm: account.trialExpiraEm },
    subscriptions,
    agora,
    flagsCtx,
  );

  // DECISÃO 3: só quando o canônico resolve RECUSADO (não no trial preservado).
  if (estado.estado === "RECUSADO") {
    const cancelou = await cancelarPreapprovalOrfaoSeRecusado({
      accountId,
      subscriptions,
    });
    if (cancelou) {
      subscriptions = await carregarSubscriptionsAcesso(accountId);
      estado = estadoContaCanonico(
        { status: account.status, trialExpiraEm: account.trialExpiraEm },
        subscriptions,
        agora,
        flagsCtx,
      );
    }
  }

  return {
    estado,
    modo: estadoCanonicoParaModoExibicao(estado.estado),
    conta: {
      id: account.id,
      status: account.status,
      trialExpiraEm: account.trialExpiraEm,
    },
    subscriptions,
  };
}
