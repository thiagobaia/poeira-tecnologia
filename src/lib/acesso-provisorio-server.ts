/**
 * Reconciliação de acesso provisório expirado (server-only).
 * Uma vez após 2h: consulta MP; não renova prazo.
 * Recusa/cancel definitivo → encerra tentativa e cancela PreApproval órfão (DECISÃO 3).
 * pending/in_process legítimo → remove provisório, mantém PreApproval (processando).
 */

import {
  AccountStatus,
  FinancialProcessStatus,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import {
  acessoProvisorioExpiradoPendenteReconciliacao,
  dadosLimparAcessoProvisorio,
  MP_STATUS_ENCERRADA_POR_RECUSA_TENTATIVA,
  processoCanceladoTerminal,
  processoRecusadoTerminal,
} from "@/lib/acesso-provisorio";
import {
  ehPlanoTrialNome,
  subscriptionTemPagamentoAcreditado,
} from "@/lib/assinatura-acesso";
import { congelarExtrasAlemDoPlanoBase } from "@/lib/congelar-extras";
import { cobraEmRetry, pagamentoAcreditado } from "@/lib/mp-cobranca-status";
import {
  cancelarPreapprovalMp,
  payment,
  preapproval,
} from "@/lib/mercadopago";
import { marcarTentativaCartaoRecusada } from "@/lib/payment-attempt";
import { encerrarClaim } from "@/lib/processo-financeiro/claim";
import { prisma } from "@/lib/prisma";

type PaymentMp = {
  id?: string | number;
  status?: string | null;
  status_detail?: string | null;
  payment_method_id?: string | null;
  date_approved?: string | null;
  date_created?: string | null;
  card?: { last_four_digits?: string | null } | null;
  payment_method?: { id?: string | null } | null;
};

/**
 * Se a janela provisória expirou, reconcilia uma vez com o MP.
 * - approved + accredited → ativa via fluxo canônico (ATIVO)
 * - pending / in_process / recycling → só remove provisório (processando, sem acesso)
 * - cancelled / rejected → encerra tentativa + claim + cancela PreApproval órfão
 */
export async function reconciliarAcessoProvisorioExpirado(opts: {
  accountId: string;
  subscriptionId: string;
}): Promise<{
  reconciliou: boolean;
  precisaAtivar: boolean;
  paymentId?: string;
  statusDetail?: string;
  encerrado: boolean;
}> {
  const sub = await prisma.subscription.findUnique({
    where: { id: opts.subscriptionId },
    select: {
      id: true,
      accountId: true,
      status: true,
      mpStatus: true,
      mpPaymentId: true,
      mpPreapprovalId: true,
      acessoProvisorioIniciadoEm: true,
      acessoProvisorioAte: true,
      upgradeParaPlanoId: true,
    },
  });

  if (!sub || sub.accountId !== opts.accountId) {
    return { reconciliou: false, precisaAtivar: false, encerrado: false };
  }

  if (!acessoProvisorioExpiradoPendenteReconciliacao(sub)) {
    return { reconciliou: false, precisaAtivar: false, encerrado: false };
  }

  // Upgrade em voo: janela expirou sem diferença acreditada → aborta intent.
  if (sub.upgradeParaPlanoId) {
    const { reverterUpgradeRecusado } = await import(
      "@/lib/mudanca-plano-server"
    );
    await reverterUpgradeRecusado({
      accountId: opts.accountId,
      subscriptionId: sub.id,
      mpStatus: "upgrade_expirado",
    });
    console.log(
      "[acesso-provisorio] prazo expirado — upgrade abortado",
      { accountId: opts.accountId, subscriptionId: sub.id },
    );
    return {
      reconciliou: true,
      precisaAtivar: false,
      encerrado: true,
      statusDetail: "upgrade_expirado",
    };
  }

  // Remove a janela imediatamente (“reconciliar uma vez”). Franquia já foi
  // consumida na abertura.
  await prisma.subscription.update({
    where: { id: sub.id },
    data: dadosLimparAcessoProvisorio(),
  });

  let paymentId = sub.mpPaymentId?.trim() || null;
  let paymentData: PaymentMp | null = null;

  let paStatusAtual: string | null = null;
  if (sub.mpPreapprovalId) {
    try {
      const pa = await preapproval.get({ id: sub.mpPreapprovalId });
      paStatusAtual = (pa.status ?? "").toLowerCase();
      if (processoCanceladoTerminal(paStatusAtual)) {
        await encerrarTentativaAposFalha({
          accountId: opts.accountId,
          subscriptionId: sub.id,
          mpStatus: "canceled",
          mpPreapprovalId: sub.mpPreapprovalId,
        });
        return {
          reconciliou: true,
          precisaAtivar: false,
          encerrado: true,
          statusDetail: "canceled",
        };
      }
    } catch (err) {
      console.error(
        "[acesso-provisorio] falha ao consultar PreApproval na expiração",
        err,
      );
    }
  }

  if (paymentId) {
    try {
      paymentData = (await payment.get({ id: paymentId })) as PaymentMp;
    } catch (err) {
      console.error(
        "[acesso-provisorio] falha ao consultar Payment na expiração",
        err,
      );
    }
  }

  if (paymentData && pagamentoAcreditado(paymentData)) {
    const { ativarSubscriptionAposPagamentoAcreditado } = await import(
      "@/lib/ativar-subscription-acreditada"
    );
    const { extrairCartaoDoPagamentoMp } = await import("@/lib/mercadopago");
    const cartao = extrairCartaoDoPagamentoMp(paymentData);
    const renovaEm = new Date();
    renovaEm.setMonth(renovaEm.getMonth() + 1);
    await ativarSubscriptionAposPagamentoAcreditado(opts.accountId, sub.id, {
      mpPaymentId: String(paymentData.id ?? paymentId),
      mpStatus: "accredited",
      mpCardLastFour: cartao.lastFour,
      mpCardBrand: cartao.brand,
      mpPreapprovalId: sub.mpPreapprovalId,
      proximaCobranca: renovaEm,
      renovaEm,
    });
    return {
      reconciliou: true,
      precisaAtivar: true,
      paymentId: String(paymentData.id ?? paymentId),
      statusDetail: "accredited",
      encerrado: false,
    };
  }

  const detail = (
    paymentData?.status_detail ??
    paymentData?.status ??
    sub.mpStatus ??
    ""
  ).toLowerCase();

  if (
    processoCanceladoTerminal(detail) ||
    processoRecusadoTerminal(detail) ||
    paymentData?.status === "rejected" ||
    paymentData?.status === "cancelled" ||
    paymentData?.status === "canceled"
  ) {
    // DECISÃO 3: recusa definitiva → cancela PreApproval órfão ainda vivo.
    if (
      sub.mpPreapprovalId &&
      paStatusAtual &&
      !processoCanceladoTerminal(paStatusAtual)
    ) {
      try {
        await cancelarPreapprovalMp(sub.mpPreapprovalId);
      } catch (err) {
        console.error(
          "[acesso-provisorio] falha ao cancelar PreApproval órfão na expiração",
          err,
        );
      }
    }
    await encerrarTentativaAposFalha({
      accountId: opts.accountId,
      subscriptionId: sub.id,
      mpStatus: detail || "rejected",
      mpPaymentId: paymentId,
      mpPreapprovalId: sub.mpPreapprovalId,
    });
    await congelarExtrasAlemDoPlanoBase(opts.accountId);
    return {
      reconciliou: true,
      precisaAtivar: false,
      encerrado: true,
      statusDetail: detail || "rejected",
    };
  }

  // pending / in_process / recycling / authorized — bloqueia provisório, mantém PreApproval.
  // Janela já foi limpa no início desta reconciliação; só atualiza mpStatus.
  if (detail) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { mpStatus: detail },
    });
  }

  console.log(
    "[acesso-provisorio] prazo expirado — acesso provisório removido (PreApproval mantido)",
    { accountId: opts.accountId, subscriptionId: sub.id, detail },
  );

  return {
    reconciliou: true,
    precisaAtivar: false,
    encerrado: false,
    statusDetail: detail || undefined,
  };
}

/**
 * Renovação sem cancelar a subscription no MP.
 * - Recycling vigente (`cobraEmRetry`): mantém Account ATIVO (MP ainda retenta).
 * - Recusa terminal: Account ATIVO → VENCIDO (MP desistiu).
 */
export async function bloquearAcessoSemCancelarAssinatura(
  accountId: string,
  subscriptionId: string,
  mpStatus: string,
  mpPaymentId?: string,
): Promise<void> {
  await removerAcessoProvisorio(subscriptionId);

  await prisma.subscription.update({
    where: { id: subscriptionId },
    data: {
      mpStatus,
      ...(mpPaymentId ? { mpPaymentId } : {}),
    },
  });

  const recyclingVigente = cobraEmRetry(mpStatus);

  if (recyclingVigente) {
    // Garante coerência com estadoContaCanonico (ATIVO + avisoRenovacao).
    // Também corrige Account VENCIDO gravado por versões anteriores do bug.
    await prisma.account.updateMany({
      where: { id: accountId, status: AccountStatus.VENCIDO },
      data: { status: AccountStatus.ATIVO },
    });
    console.log(
      `[acesso-provisorio] Renovação em recycling — account ${accountId} permanece ATIVO, mpStatus=${mpStatus}`,
    );
    return;
  }

  await prisma.account.updateMany({
    where: { id: accountId, status: AccountStatus.ATIVO },
    data: { status: AccountStatus.VENCIDO },
  });

  console.log(
    `[acesso-provisorio] Recusa terminal de renovação — account ${accountId} → VENCIDO, mpStatus=${mpStatus}`,
  );
}

/**
 * Após recusa de 1ª cobrança: encerra as demais PENDENTES sem accredited da
 * mesma conta (checkouts empilhados / PreApprovals órfãos), cancelando o PA
 * no MP quando existir. Multi-cliente: sempre filtrado por accountId.
 */
async function encerrarTentativasOrfasAposRecusa(
  accountId: string,
  subscriptionIdRecusada: string,
): Promise<void> {
  const orfas = await prisma.subscription.findMany({
    where: {
      accountId,
      id: { not: subscriptionIdRecusada },
      status: SubscriptionStatus.PENDENTE,
    },
    select: {
      id: true,
      mpStatus: true,
      mpPreapprovalId: true,
      plan: { select: { nome: true } },
    },
  });

  for (const orfa of orfas) {
    if (ehPlanoTrialNome(orfa.plan.nome)) continue;
    if (subscriptionTemPagamentoAcreditado(orfa)) continue;

    const preapprovalId = orfa.mpPreapprovalId?.trim() || null;
    if (preapprovalId) {
      try {
        await cancelarPreapprovalMp(preapprovalId);
      } catch (err) {
        console.error(
          "[acesso-provisorio] cancelar PA órfão após recusa falhou",
          { accountId, subscriptionId: orfa.id, preapprovalId, err },
        );
      }
    }

    await encerrarTentativaAposFalha({
      accountId,
      subscriptionId: orfa.id,
      mpStatus: MP_STATUS_ENCERRADA_POR_RECUSA_TENTATIVA,
      mpPreapprovalId: preapprovalId,
    });
    console.log(
      `[acesso-provisorio] Tentativa órfã encerrada por recusa — account ${accountId}, sub ${orfa.id}`,
    );
  }
}

/**
 * Recusa da 1ª cobrança cartão já visível no MP (authorized_payments).
 * PreApproval authorized ≠ payment aprovado — não abrir provisório.
 */
export async function recusarCobrancaCartaoLocal(opts: {
  accountId: string;
  subscriptionId: string;
  attemptId?: string;
  mpStatus: string;
  mpPaymentId?: string | null;
  mpPreapprovalId?: string | null;
  encerrarPrimeiraCobranca?: boolean;
}): Promise<void> {
  await marcarTentativaCartaoRecusada({
    subscriptionId: opts.subscriptionId,
    attemptId: opts.attemptId,
    mpPreapprovalId: opts.mpPreapprovalId,
    mpPaymentId: opts.mpPaymentId,
    mpStatus: opts.mpStatus,
    mpStatusDetail: opts.mpStatus,
  });

  if (opts.encerrarPrimeiraCobranca) {
    await encerrarPrimeiraCobrancaRecusada({
      accountId: opts.accountId,
      subscriptionId: opts.subscriptionId,
      mpStatus: opts.mpStatus,
      mpPaymentId: opts.mpPaymentId,
      mpPreapprovalId: opts.mpPreapprovalId,
    });
    return;
  }

  await prisma.subscription.update({
    where: { id: opts.subscriptionId },
    data: {
      mpStatus: opts.mpStatus,
      ...(opts.mpPaymentId ? { mpPaymentId: opts.mpPaymentId } : {}),
      ...dadosLimparAcessoProvisorio(),
    },
  });
}

export async function encerrarPrimeiraCobrancaRecusada(opts: {
  accountId: string;
  subscriptionId: string;
  mpStatus: string;
  mpPaymentId?: string | null;
  mpPreapprovalId?: string | null;
}): Promise<void> {
  if (opts.mpPreapprovalId?.trim()) {
    try {
      await cancelarPreapprovalMp(opts.mpPreapprovalId.trim());
    } catch (err) {
      console.error(
        "[acesso-provisorio] cancelar PA após recusa 1ª cobrança falhou",
        { preapprovalId: opts.mpPreapprovalId, err },
      );
    }
  }

  await encerrarTentativaAposFalha({
    accountId: opts.accountId,
    subscriptionId: opts.subscriptionId,
    mpStatus: opts.mpStatus,
    mpPaymentId: opts.mpPaymentId,
    mpPreapprovalId: opts.mpPreapprovalId,
  });
  await encerrarTentativasOrfasAposRecusa(
    opts.accountId,
    opts.subscriptionId,
  );
  await congelarExtrasAlemDoPlanoBase(opts.accountId);
}

/** Encerra tentativa/claim após cancel/reject — nunca reativa PreApproval. */
export async function encerrarTentativaAposFalha(opts: {
  accountId: string;
  subscriptionId: string;
  mpStatus: string;
  mpPaymentId?: string | null;
  mpPreapprovalId?: string | null;
}): Promise<void> {
  await prisma.subscription.updateMany({
    where: {
      id: opts.subscriptionId,
      status: { not: SubscriptionStatus.CANCELADA },
    },
    data: {
      status: SubscriptionStatus.CANCELADA,
      mpStatus: opts.mpStatus,
      canceladaEm: new Date(),
      ...(opts.mpPaymentId ? { mpPaymentId: opts.mpPaymentId } : {}),
      ...(opts.mpPreapprovalId
        ? { mpPreapprovalId: opts.mpPreapprovalId }
        : {}),
      ...dadosLimparAcessoProvisorio(),
    },
  });

  // Já cancelada: só remove o prazo vigente.
  await prisma.subscription.updateMany({
    where: {
      id: opts.subscriptionId,
      status: SubscriptionStatus.CANCELADA,
      acessoProvisorioAte: { not: null },
    },
    data: dadosLimparAcessoProvisorio(),
  });

  const claim = await prisma.financialProcessClaim.findFirst({
    where: {
      accountId: opts.accountId,
      status: FinancialProcessStatus.ABERTO,
    },
  });
  if (claim) {
    await encerrarClaim(claim.id, FinancialProcessStatus.FALHOU, {
      subscriptionId: opts.subscriptionId,
      mpPaymentId: opts.mpPaymentId ?? undefined,
      mpPreapprovalId: opts.mpPreapprovalId ?? undefined,
    });
  }
}

/** Remove só o acesso provisório (ex.: reject com recycling ainda possível). */
export async function removerAcessoProvisorio(
  subscriptionId: string,
): Promise<void> {
  await prisma.subscription.updateMany({
    where: { id: subscriptionId },
    data: dadosLimparAcessoProvisorio(),
  });
}

/**
 * Percorre subscriptions da conta e reconcilia provisórios expirados.
 * Retorna se ainda há provisório vigente após a passagem.
 */
export async function sincronizarAcessosProvisoriosDaConta(
  accountId: string,
  agora: Date = new Date(),
): Promise<void> {
  const subs = await prisma.subscription.findMany({
    where: {
      accountId,
      acessoProvisorioAte: { not: null },
      status: { not: SubscriptionStatus.ATIVA },
    },
    select: {
      id: true,
      status: true,
      mpStatus: true,
      mpPaymentId: true,
      mpPreapprovalId: true,
      acessoProvisorioIniciadoEm: true,
      acessoProvisorioAte: true,
    },
    take: 10,
  });

  for (const sub of subs) {
    if (!acessoProvisorioExpiradoPendenteReconciliacao(sub, agora)) continue;
    const result = await reconciliarAcessoProvisorioExpirado({
      accountId,
      subscriptionId: sub.id,
    });
    if (result.precisaAtivar && result.paymentId) {
      // Ativação completa fica no webhook; aqui só sinalizamos nos logs.
      // O caller de acesso pode forçar reconsulta — payment accredited
      // deve chegar via webhook. Se já accredited no GET, disparamos update mínimo.
      console.log(
        "[acesso-provisorio] expiração encontrou payment accredited — aguardando/ativando via fluxo canônico",
        { accountId, subscriptionId: sub.id, paymentId: result.paymentId },
      );
    }
  }
}
