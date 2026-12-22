import {
  AccountStatus,
  PaymentAttemptStatus,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import { sincronizarAcessosProvisoriosDaConta } from "@/lib/acesso-provisorio-server";
import {
  acessoPagoAindaPermitido,
  contaTevePagamentoAcreditado,
  ehPlanoTrialNome,
  encontrarAssinaturaAtivaPaga,
  encontrarAssinaturaTrialAtiva,
  encontrarUltimaAssinaturaAcreditadaEncerrada,
  fimPeriodoPago,
  subscriptionTemPagamentoAcreditado,
  type SubscriptionAcesso,
} from "@/lib/assinatura-acesso";
import {
  buscarPaymentMaisRecenteDaAssinaturaMp,
  payment,
} from "@/lib/mercadopago";
import { cobraEmRetry, pagamentoAcreditado } from "@/lib/mp-cobranca-status";
import { prisma } from "@/lib/prisma";

const selectSubscriptionAcesso = {
  id: true,
  status: true,
  mpStatus: true,
  mpPaymentId: true,
  mpPreapprovalId: true,
  metodoPagamento: true,
  proximaCobranca: true,
  renovaEm: true,
  cortesiaAte: true,
  criadaEm: true,
  canceladaEm: true,
  precoPagoNoMomento: true,
  acessoProvisorioIniciadoEm: true,
  acessoProvisorioAte: true,
  proximoPlanoId: true,
  upgradeParaPlanoId: true,
  trocaMetodoAgendadaPara: true,
  ultimaReconciliacaoEm: true,
  plan: {
    select: {
      id: true,
      nome: true,
      maxUnidades: true,
      temDominioCustom: true,
      features: true,
      preco: true,
    },
  },
} as const;

export async function carregarSubscriptionsAcesso(
  accountId: string,
): Promise<SubscriptionAcesso[]> {
  return prisma.subscription.findMany({
    where: { accountId },
    select: selectSubscriptionAcesso,
    orderBy: { criadaEm: "desc" },
    take: 50,
  });
}

/**
 * Alinha Account.status com assinatura / período pago real.
 * - ATIVA comercial válida (accredited / admin / recycling) → ATIVO
 * - CANCELADA accredited com período futuro → ATIVO
 * - Trial ATIVA sem pagamento acreditado → TRIAL (não rebaixa a CANCELADO)
 * - Sem ATIVA válida e sem accredited → CANCELADO se estava ATIVO
 * - Período accredited expirado → CANCELADO
 * Também corrige contaminação: ATIVA + authorized (sem accredited) → PENDENTE.
 * Conta já em TRIAL/VENCIDO: early-return (não altera aqui).
 */
export async function sincronizarStatusAposPeriodoPago(
  accountId: string,
  agora: Date = new Date(),
): Promise<AccountStatus> {
  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: { status: true },
  });

  if (!account) {
    return AccountStatus.CANCELADO;
  }

  if (
    account.status === AccountStatus.TRIAL ||
    account.status === AccountStatus.VENCIDO
  ) {
    return account.status;
  }

  let subscriptions = await carregarSubscriptionsAcesso(accountId);

  // Contaminação: ATIVA + authorized (ativação indevida por preapproval).
  // Demote para PENDENTE — só payment accredited reativa.
  // Não demote pending/in_process: renovação pode sobrescrever mpStatus temporariamente.
  const contaminadas = subscriptions.filter((s) => {
    if (s.status !== SubscriptionStatus.ATIVA) return false;
    if (ehPlanoTrialNome(s.plan.nome)) return false;
    if (!s.mpPreapprovalId?.trim()) return false;
    if (subscriptionTemPagamentoAcreditado(s)) return false;
    if (cobraEmRetry(s.mpStatus)) return false;
    return (s.mpStatus ?? "").trim().toLowerCase() === "authorized";
  });

  if (contaminadas.length > 0) {
    await prisma.subscription.updateMany({
      where: { id: { in: contaminadas.map((s) => s.id) } },
      data: { status: SubscriptionStatus.PENDENTE },
    });
    subscriptions = await carregarSubscriptionsAcesso(accountId);
  }

  if (encontrarAssinaturaAtivaPaga(subscriptions)) {
    if (account.status !== AccountStatus.ATIVO) {
      await prisma.account.update({
        where: { id: accountId },
        data: { status: AccountStatus.ATIVO },
      });
      return AccountStatus.ATIVO;
    }
    return account.status;
  }

  // Sem ATIVA comercial válida: Trial ATIVA (concessão admin / cadastro) não
  // pode ser rebaixado a CANCELADO — alinha para TRIAL.
  // (Aqui status já foi filtrado: não é TRIAL/VENCIDO — ver early-return acima.)
  if (!contaTevePagamentoAcreditado(subscriptions)) {
    if (encontrarAssinaturaTrialAtiva(subscriptions)) {
      await prisma.account.update({
        where: { id: accountId },
        data: { status: AccountStatus.TRIAL },
      });
      return AccountStatus.TRIAL;
    }
    if (account.status === AccountStatus.ATIVO) {
      await prisma.account.update({
        where: { id: accountId },
        data: { status: AccountStatus.CANCELADO },
      });
      return AccountStatus.CANCELADO;
    }
    return account.status;
  }

  const vigente = acessoPagoAindaPermitido(subscriptions, agora);

  if (vigente) {
    if (account.status !== AccountStatus.ATIVO) {
      await prisma.account.update({
        where: { id: accountId },
        data: { status: AccountStatus.ATIVO },
      });
      return AccountStatus.ATIVO;
    }
    return AccountStatus.ATIVO;
  }

  if (account.status !== AccountStatus.CANCELADO) {
    await prisma.account.update({
      where: { id: accountId },
      data: { status: AccountStatus.CANCELADO },
    });
  }
  return AccountStatus.CANCELADO;
}

/**
 * Resolve se o tenant deve ser considerado acessível (não bloqueado por
 * cancelamento), sincronizando status se necessário.
 * Usa `temAcessoGeral` de `estadoContaCanonico` (fonte única).
 */
export async function tenantAcessoPermitidoPorAssinatura(
  accountId: string,
  accountStatus: AccountStatus,
  agora: Date = new Date(),
): Promise<{
  permitido: boolean;
  status: AccountStatus;
  acessoProvisorio: boolean;
  temAcessoDominio: boolean;
}> {
  await sincronizarAcessosProvisoriosDaConta(accountId, agora);

  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: { status: true, trialExpiraEm: true },
  });

  if (!account) {
    return {
      permitido: false,
      status: AccountStatus.CANCELADO,
      acessoProvisorio: false,
      temAcessoDominio: false,
    };
  }

  // TRIAL / VENCIDO: não altera Account.status aqui; canônico decide acesso.
  let status = account.status;
  if (
    accountStatus !== AccountStatus.TRIAL &&
    accountStatus !== AccountStatus.VENCIDO &&
    account.status !== AccountStatus.TRIAL &&
    account.status !== AccountStatus.VENCIDO
  ) {
    status = await sincronizarStatusAposPeriodoPago(accountId, agora);
  }

  const subscriptions = await carregarSubscriptionsAcesso(accountId);
  const { estadoContaCanonico } = await import("@/lib/estado-conta-canonico");
  const estado = estadoContaCanonico(
    { status, trialExpiraEm: account.trialExpiraEm },
    subscriptions,
    agora,
  );

  // DECISÃO 3 na reconciliação do tenant (GET implícito do proxy).
  if (estado.estado === "RECUSADO") {
    const { cancelarPreapprovalOrfaoSeRecusado } = await import(
      "@/lib/estado-conta-canonico-server"
    );
    await cancelarPreapprovalOrfaoSeRecusado({ accountId, subscriptions });
  }

  // TRIAL/VENCIDO sem acesso geral: proxy reescreve para /trial-vencido
  // (não redireciona ao root).
  if (
    !estado.temAcessoGeral &&
    (status === AccountStatus.TRIAL || status === AccountStatus.VENCIDO)
  ) {
    return {
      permitido: true,
      status,
      acessoProvisorio: false,
      temAcessoDominio: false,
    };
  }

  return {
    permitido: estado.temAcessoGeral,
    status,
    acessoProvisorio: estado.estado === "PROVISORIO",
    temAcessoDominio: estado.temAcessoDominio,
  };
}

/**
 * Prova real de pagamento para liberar cancelamento.
 * NÃO confia só em Subscription.mpStatus (pode ficar defasado sem webhook).
 * Ordem: PaymentAttempt ACREDITADO → mpStatus local → GET payment no MP.
 */
export async function pagamentoConfirmadoParaCancelar(opts: {
  accountId: string;
  subscriptionId: string;
  mpStatus?: string | null;
  mpPaymentId?: string | null;
  mpPreapprovalId?: string | null;
}): Promise<boolean> {
  const attempt = await prisma.paymentAttempt.findFirst({
    where: {
      subscriptionId: opts.subscriptionId,
      status: PaymentAttemptStatus.ACREDITADO,
    },
    select: { id: true },
  });
  if (attempt) return true;

  if ((opts.mpStatus ?? "").toLowerCase() === "accredited") return true;

  let paymentId = opts.mpPaymentId?.trim() || null;
  if (!paymentId) {
    const encontrado = await buscarPaymentMaisRecenteDaAssinaturaMp({
      accountId: opts.accountId,
      subscriptionId: opts.subscriptionId,
      preapprovalId: opts.mpPreapprovalId,
    });
    paymentId = encontrado?.id ?? null;
  }
  if (!paymentId) return false;

  try {
    const data = await payment.get({ id: paymentId });
    return pagamentoAcreditado(data);
  } catch (err) {
    console.error("[cancelar] GET payment para prova falhou", {
      paymentId,
      subscriptionId: opts.subscriptionId,
      err,
    });
    return false;
  }
}

export function dataFimObrigatoriaParaCancelar(
  subscription: Pick<
    SubscriptionAcesso,
    "proximaCobranca" | "renovaEm"
  >,
): { ok: true; fim: Date } | { ok: false; error: string } {
  const fim = fimPeriodoPago(subscription);
  if (!fim) {
    return {
      ok: false,
      error:
        "Não foi possível determinar o fim do período já pago. Contate o suporte antes de cancelar.",
    };
  }
  return { ok: true, fim };
}

export { SubscriptionStatus, encontrarUltimaAssinaturaAcreditadaEncerrada };
