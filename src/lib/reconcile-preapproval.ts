/**
 * Reconciliação automática PreApproval ↔ Subscription.
 * Camada de recuperação quando webhook subscription_authorized_payment falha.
 * Não altera criação nem a state machine — só sincroniza o que o MP já cobrou.
 */

import {
  FinancialProcessStatus,
  MetodoPagamento,
  PaymentAttemptStatus,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import {
  recusarCobrancaCartaoLocal,
  removerAcessoProvisorio,
  encerrarTentativaAposFalha,
} from "@/lib/acesso-provisorio-server";
import { ehPrimeiraCobrancaAssinatura } from "@/lib/assinatura-acesso";
import { ativarSubscriptionAposPagamentoAcreditado } from "@/lib/ativar-subscription-acreditada";
import {
  buscarPaymentMaisRecenteDaAssinaturaMp,
  consultarCobrancaMaisRecenteDoPreapproval,
  extrairCartaoDoPagamentoMp,
  payment,
  preapproval,
} from "@/lib/mercadopago";
import {
  cobrancaCartaoRecusada,
  ehValidacaoCartaoMp,
  mpStatusRecusaCobranca,
  pagamentoAcreditado,
} from "@/lib/mp-cobranca-status";
import {
  garantirTentativaCartaoAcreditada,
  marcarTentativaCartaoExpirada,
} from "@/lib/payment-attempt";
import { posAtivacaoAcreditada } from "@/lib/pos-ativacao-acreditada";
import { prisma } from "@/lib/prisma";

const IDADE_MIN_MS = 3 * 60 * 1000;
const IDADE_MAX_MS = 48 * 60 * 60 * 1000;
/** Claim aberto recente = fluxo de checkout ainda em curso — não disputa. */
const CLAIM_RECENTE_MS = 3 * 60 * 1000;

type PreapprovalSummarized = {
  charged_quantity?: number | string | null;
  last_charged_date?: string | null;
  semaphore?: string | null;
};

type PreapprovalMp = {
  id?: string;
  status?: string | null;
  summarized?: PreapprovalSummarized | null;
};

type PaymentMp = {
  id?: string | number;
  status?: string | null;
  status_detail?: string | null;
  operation_type?: string | null;
  transaction_amount?: number | null;
  payment_method_id?: string | null;
  payment_method?: { id?: string | null } | null;
  card?: { last_four_digits?: string | null } | null;
};

export type ResultadoReconcilePreapproval =
  | { outcome: "synced"; paymentId: string; antes: string; depois: "accredited" }
  | { outcome: "recusado"; paymentId: string; mpStatus: string }
  | { outcome: "expirado"; motivo: string }
  | { outcome: "skip"; motivo: string }
  | { outcome: "noop"; motivo: string }
  | { outcome: "erro"; erro: string };

function summarizedIndicaCobranca(
  summarized: PreapprovalSummarized | null | undefined,
): boolean {
  // Sem summarized no payload → ainda tenta payment search (fonte de verdade).
  if (!summarized) return true;
  const qty = Number(summarized.charged_quantity ?? 0);
  if (Number.isFinite(qty) && qty > 0) return true;
  if (summarized.last_charged_date?.trim()) return true;
  const sem = (summarized.semaphore ?? "").toLowerCase();
  return sem === "green";
}

async function claimRecenteAberto(
  accountId: string,
  subscriptionId: string,
  agora: Date,
): Promise<boolean> {
  const limiar = new Date(agora.getTime() - CLAIM_RECENTE_MS);
  const claim = await prisma.financialProcessClaim.findFirst({
    where: {
      accountId,
      subscriptionId,
      status: FinancialProcessStatus.ABERTO,
      iniciadoEm: { gt: limiar },
    },
    select: { id: true },
  });
  return Boolean(claim);
}

async function marcarTentativaAcreditada(opts: {
  subscriptionId: string
  paymentId: string
  statusDetail: string | null
  valor?: number
  mpPreapprovalId?: string | null
}) {
  return garantirTentativaCartaoAcreditada({
    subscriptionId: opts.subscriptionId,
    paymentId: opts.paymentId,
    statusDetail: opts.statusDetail,
    valor: opts.valor,
    mpPreapprovalId: opts.mpPreapprovalId,
  })
}

async function marcarUltimaReconciliacao(subscriptionId: string, agora: Date) {
  try {
    await prisma.subscription.update({
      where: { id: subscriptionId },
      data: { ultimaReconciliacaoEm: agora },
    });
  } catch (err) {
    console.error("[reconcile] falha ao gravar ultimaReconciliacaoEm", {
      subscriptionId,
      err,
    });
  }
}

/**
 * Reconcilia UMA subscription authorized/pending contra o MP.
 * Idempotente: já accredited → skip sem GET.
 * Alias público: `reconciliarSubscription`.
 */
export async function reconciliarPreapprovalSubscription(
  subscriptionId: string,
  opts?: { agora?: Date; forcarIdade?: boolean },
): Promise<ResultadoReconcilePreapproval> {
  const agora = opts?.agora ?? new Date();

  const sub = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: {
      id: true,
      accountId: true,
      status: true,
      mpStatus: true,
      mpPaymentId: true,
      mpPreapprovalId: true,
      proximaCobranca: true,
      renovaEm: true,
      criadaEm: true,
    },
  });

  if (!sub) {
    return { outcome: "skip", motivo: "subscription_inexistente" };
  }

  const mpAntes = (sub.mpStatus ?? "").toLowerCase();
  if (mpAntes === "accredited") {
    await marcarUltimaReconciliacao(sub.id, agora);
    return { outcome: "skip", motivo: "ja_accredited" };
  }

  if (mpAntes !== "authorized" && mpAntes !== "pending") {
    await marcarUltimaReconciliacao(sub.id, agora);
    return { outcome: "skip", motivo: `mpStatus_${mpAntes || "vazio"}` };
  }

  if (sub.status === SubscriptionStatus.CANCELADA) {
    await marcarUltimaReconciliacao(sub.id, agora);
    return { outcome: "skip", motivo: "subscription_cancelada" };
  }

  if (!opts?.forcarIdade) {
    const idade = agora.getTime() - sub.criadaEm.getTime();
    if (idade < IDADE_MIN_MS) {
      return { outcome: "skip", motivo: "muito_recente" };
    }
    if (idade > IDADE_MAX_MS) {
      await marcarUltimaReconciliacao(sub.id, agora);
      return { outcome: "skip", motivo: "muito_antiga" };
    }
  }

  if (await claimRecenteAberto(sub.accountId, sub.id, agora)) {
    return { outcome: "skip", motivo: "claim_aberta_recente" };
  }

  // Marca antes das chamadas ao MP — evita martelar SSR/status a cada request.
  await marcarUltimaReconciliacao(sub.id, agora);

  const preapprovalId = sub.mpPreapprovalId?.trim();
  if (!preapprovalId) {
    return { outcome: "noop", motivo: "sem_preapproval_id" };
  }

  let pa: PreapprovalMp;
  try {
    pa = (await preapproval.get({ id: preapprovalId })) as PreapprovalMp;
  } catch (err) {
    console.error("[reconcile] GET preapproval falhou", {
      subscriptionId,
      preapprovalId,
      err,
    });
    return { outcome: "erro", erro: "get_preapproval_falhou" };
  }

  const paStatus = (pa.status ?? "").toLowerCase();
  if (paStatus !== "authorized") {
    return { outcome: "noop", motivo: `preapproval_${paStatus || "vazio"}` };
  }

  if (!summarizedIndicaCobranca(pa.summarized ?? null)) {
    return { outcome: "noop", motivo: "summarized_sem_cobranca" };
  }

  let paymentId = sub.mpPaymentId?.trim() || null;
  if (!paymentId) {
    const encontrado = await buscarPaymentMaisRecenteDaAssinaturaMp({
      accountId: sub.accountId,
      subscriptionId: sub.id,
      preapprovalId,
    });
    paymentId = encontrado?.id ?? null;
  }

  if (!paymentId) {
    return { outcome: "noop", motivo: "payment_nao_encontrado" };
  }

  let paymentData: PaymentMp;
  try {
    paymentData = (await payment.get({ id: paymentId })) as PaymentMp;
  } catch (err) {
    console.error("[reconcile] GET payment falhou", {
      subscriptionId,
      paymentId,
      err,
    });
    return { outcome: "erro", erro: "get_payment_falhou" };
  }

  if (ehValidacaoCartaoMp(paymentData)) {
    return { outcome: "noop", motivo: "card_validation" };
  }

  if (!pagamentoAcreditado(paymentData)) {
    const status = (paymentData.status ?? "").toLowerCase();
    const detail = (paymentData.status_detail ?? "").toLowerCase();
    // authorized_payments rejected/cc_rejected_* : fecha attempt, tira provisório.
    if (cobrancaCartaoRecusada(status, detail)) {
      const mpStatus = mpStatusRecusaCobranca(status, detail);
      await recusarCobrancaCartaoLocal({
        accountId: sub.accountId,
        subscriptionId: sub.id,
        mpStatus,
        mpPaymentId: paymentId,
        mpPreapprovalId: preapprovalId,
        encerrarPrimeiraCobranca: ehPrimeiraCobrancaAssinatura(sub),
      });
      console.log("[reconcile] cobrança recusada — attempt RECUSADO", {
        subscriptionId: sub.id,
        paymentId,
        mpStatus,
      });
      return { outcome: "recusado", paymentId, mpStatus };
    }
    return {
      outcome: "noop",
      motivo: `payment_${status || "vazio"}_${detail || "sem_detail"}`,
    };
  }

  const cartao = extrairCartaoDoPagamentoMp(paymentData);
  const metodoId = (
    paymentData.payment_method_id ??
    paymentData.payment_method?.id ??
    ""
  )
    .toString()
    .toLowerCase();
  const ehPixOuBoleto =
    metodoId === "pix" || metodoId === "bolbradesco" || metodoId === "pec";

  const renovaEm = new Date();
  renovaEm.setMonth(renovaEm.getMonth() + 1);

  await marcarTentativaAcreditada({
    subscriptionId: sub.id,
    paymentId,
    statusDetail: paymentData.status_detail
      ? String(paymentData.status_detail)
      : "accredited",
    valor: Number(paymentData.transaction_amount ?? 0),
    mpPreapprovalId: preapprovalId,
  });

  const { ativou, jaEstavaAtiva } =
    await ativarSubscriptionAposPagamentoAcreditado(sub.accountId, sub.id, {
      mpPaymentId: paymentId,
      mpStatus: "accredited",
      mpCardLastFour: ehPixOuBoleto ? null : cartao.lastFour,
      mpCardBrand: ehPixOuBoleto ? null : cartao.brand,
      mpPreapprovalId: preapprovalId,
      proximaCobranca: renovaEm,
      renovaEm,
    });

  if (ativou) {
    const valorPago = Number(paymentData.transaction_amount ?? 0);
    await posAtivacaoAcreditada({
      accountId: sub.accountId,
      subscriptionId: sub.id,
      valorPago,
      jaEstavaAtiva,
    });
  }

  console.log(
    `[reconcile] sync subscription accountId=${sub.accountId} antes=${mpAntes || "null"} depois=accredited paymentId=${paymentId}`,
  );

  return {
    outcome: "synced",
    paymentId,
    antes: mpAntes || "null",
    depois: "accredited",
  };
}

/** Alias canônico — uma subscription por chamada (SSR / worker / admin). */
export const reconciliarSubscription = reconciliarPreapprovalSubscription;

/**
 * Safety net: attempt cartão PENDENTE com expiraEm vencido (2h).
 * GET no MP; recusa → RECUSADO; accredited → promove; sem payment → EXPIRADO.
 */
export async function reconciliarTentativasCartaoExpiradas(opts?: {
  agora?: Date;
  accountId?: string;
  limite?: number;
}): Promise<{ recusadas: number; expiradas: number; promovidas: number }> {
  const agora = opts?.agora ?? new Date();
  const limite = opts?.limite ?? 40;

  const tentativas = await prisma.paymentAttempt.findMany({
    where: {
      metodoPagamento: MetodoPagamento.CARTAO,
      status: PaymentAttemptStatus.PENDENTE,
      expiraEm: { lte: agora },
      ...(opts?.accountId
        ? { subscription: { accountId: opts.accountId } }
        : {}),
    },
    orderBy: { expiraEm: "asc" },
    take: limite,
    select: {
      id: true,
      subscriptionId: true,
      subscription: {
        select: {
          id: true,
          accountId: true,
          status: true,
          mpStatus: true,
          mpPreapprovalId: true,
          mpPaymentId: true,
          proximaCobranca: true,
          renovaEm: true,
        },
      },
    },
  });

  let recusadas = 0;
  let expiradas = 0;
  let promovidas = 0;

  for (const attempt of tentativas) {
    const sub = attempt.subscription;
    const preapprovalId = sub.mpPreapprovalId?.trim() ?? "";
    try {
      if (preapprovalId) {
        const cobranca =
          await consultarCobrancaMaisRecenteDoPreapproval(preapprovalId);
        if (cobranca.ok && cobranca.encontrada && cobranca.recusada) {
          const mpStatus = mpStatusRecusaCobranca(
            cobranca.paymentStatus,
            cobranca.statusDetail,
          );
          await recusarCobrancaCartaoLocal({
            accountId: sub.accountId,
            subscriptionId: sub.id,
            attemptId: attempt.id,
            mpStatus,
            mpPaymentId: cobranca.paymentId,
            mpPreapprovalId: preapprovalId,
            encerrarPrimeiraCobranca: ehPrimeiraCobrancaAssinatura(sub),
          });
          recusadas++;
          continue;
        }
        if (cobranca.ok && cobranca.encontrada && !cobranca.recusada) {
          const r = await reconciliarPreapprovalSubscription(sub.id, {
            agora,
            forcarIdade: true,
          });
          if (r.outcome === "synced") {
            promovidas++;
            continue;
          }
          if (r.outcome === "recusado") {
            recusadas++;
            continue;
          }
        }
      }

      await marcarTentativaCartaoExpirada({
        subscriptionId: sub.id,
        attemptId: attempt.id,
        mpStatus: sub.mpStatus ?? "expired",
      });
      await removerAcessoProvisorio(sub.id);
      if (ehPrimeiraCobrancaAssinatura(sub)) {
        await encerrarTentativaAposFalha({
          accountId: sub.accountId,
          subscriptionId: sub.id,
          mpStatus: "expired",
          mpPreapprovalId: preapprovalId || null,
        });
      }
      expiradas++;
    } catch (err) {
      console.error("[reconcile] falha ao expirar attempt cartão", {
        attemptId: attempt.id,
        subscriptionId: sub.id,
        err,
      });
    }
  }

  return { recusadas, expiradas, promovidas };
}

/**
 * Batch do cron:
 * 1) Janela canônica: criadaEm entre 3min–48h (1ª cobrança / checkout).
 * 2) Recuperação: ATIVA ainda em authorized/pending (ex.: demotion Bug 3
 *    ou webhook perdido em assinatura antiga) — sem filtro de idade.
 */
export async function reconciliarPreapprovalsPendentes(opts?: {
  agora?: Date;
  limite?: number;
}): Promise<{
  candidatas: number;
  synced: number;
  skipped: number;
  noop: number;
  recusados: number;
  expirados: number;
  erros: number;
}> {
  const agora = opts?.agora ?? new Date();
  const limite = opts?.limite ?? 40;
  const minCriada = new Date(agora.getTime() - IDADE_MAX_MS);
  const maxCriada = new Date(agora.getTime() - IDADE_MIN_MS);

  const select = { id: true, accountId: true } as const;

  const [janelaCheckout, ativasTravadas] = await Promise.all([
    prisma.subscription.findMany({
      where: {
        mpStatus: { in: ["authorized", "pending"] },
        mpPreapprovalId: { not: null },
        status: { not: SubscriptionStatus.CANCELADA },
        criadaEm: { gte: minCriada, lte: maxCriada },
      },
      orderBy: { criadaEm: "asc" },
      take: limite,
      select,
    }),
    prisma.subscription.findMany({
      where: {
        mpStatus: { in: ["authorized", "pending"] },
        mpPreapprovalId: { not: null },
        status: SubscriptionStatus.ATIVA,
      },
      orderBy: { criadaEm: "asc" },
      take: Math.min(20, limite),
      select,
    }),
  ]);

  const vistos = new Set<string>();
  const candidatas: { id: string; accountId: string }[] = [];
  for (const c of [...janelaCheckout, ...ativasTravadas]) {
    if (vistos.has(c.id)) continue;
    vistos.add(c.id);
    candidatas.push(c);
    if (candidatas.length >= limite) break;
  }

  let synced = 0;
  let skipped = 0;
  let noop = 0;
  let recusados = 0;
  let erros = 0;

  for (const c of candidatas) {
    try {
      const r = await reconciliarPreapprovalSubscription(c.id, {
        agora,
        forcarIdade: true, // já filtrado / recuperação ATIVA
      });
      if (r.outcome === "synced") synced++;
      else if (r.outcome === "skip") skipped++;
      else if (r.outcome === "noop") noop++;
      else if (r.outcome === "recusado") recusados++;
      else erros++;
    } catch (err) {
      erros++;
      console.error("[reconcile] falha inesperada", {
        subscriptionId: c.id,
        accountId: c.accountId,
        err,
      });
    }
  }

  const expiracao = await reconciliarTentativasCartaoExpiradas({
    agora,
    limite,
  });
  recusados += expiracao.recusadas;

  return {
    candidatas: candidatas.length,
    synced,
    skipped,
    noop,
    recusados,
    expirados: expiracao.expiradas,
    erros,
  };
}

/** Timeout curto para reconcile on-demand no status (não bloqueia a resposta). */
export async function reconciliarPreapprovalComTimeout(
  subscriptionId: string,
  timeoutMs = 2500,
): Promise<ResultadoReconcilePreapproval | { outcome: "timeout" }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      reconciliarSubscription(subscriptionId),
      new Promise<{ outcome: "timeout" }>((resolve) => {
        timer = setTimeout(() => resolve({ outcome: "timeout" }), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Stale = nunca reconciliada ou última rodada há mais de 3 min. */
export const RECONCILE_STALE_MS = 3 * 60 * 1000;
/** Timeout do reconcile on-demand em SSR (dashboard / pagamento). */
export const RECONCILE_SSR_TIMEOUT_MS = 3000;

/**
 * Reconcile on-demand de UMA subscription se mpStatus stale (authorized/pending)
 * e `ultimaReconciliacaoEm` ausente ou > 3 min. Timeout 3s → estado antigo + log.
 */
export async function reconciliarSubscriptionSeStale(
  subscriptionId: string,
  opts?: { timeoutMs?: number; agora?: Date },
): Promise<ResultadoReconcilePreapproval | { outcome: "timeout" | "fresh" | "ineligivel" }> {
  const agora = opts?.agora ?? new Date();
  const timeoutMs = opts?.timeoutMs ?? RECONCILE_SSR_TIMEOUT_MS;

  const sub = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: {
      id: true,
      mpStatus: true,
      mpPreapprovalId: true,
      ultimaReconciliacaoEm: true,
      status: true,
    },
  });

  if (!sub) {
    return { outcome: "ineligivel" };
  }

  const st = (sub.mpStatus ?? "").toLowerCase();
  if (st !== "authorized" && st !== "pending") {
    return { outcome: "ineligivel" };
  }
  if (sub.status === SubscriptionStatus.CANCELADA) {
    return { outcome: "ineligivel" };
  }
  if (!sub.mpPreapprovalId?.trim()) {
    return { outcome: "ineligivel" };
  }

  if (
    sub.ultimaReconciliacaoEm &&
    agora.getTime() - sub.ultimaReconciliacaoEm.getTime() < RECONCILE_STALE_MS
  ) {
    return { outcome: "fresh" };
  }

  const r = await reconciliarPreapprovalComTimeout(subscriptionId, timeoutMs);
  if (r.outcome === "timeout") {
    console.warn("[reconcile] on-demand SSR timeout — renderizando estado antigo", {
      subscriptionId,
      timeoutMs,
    });
  }
  return r;
}

/**
 * Encontra a subscription vigente candidata a reconcile (authorized/pending)
 * e dispara `reconciliarSubscriptionSeStale` só nela.
 */
export async function reconciliarVigenteDaContaSeStale(
  accountId: string,
  opts?: { timeoutMs?: number; agora?: Date },
): Promise<void> {
  const agora = opts?.agora ?? new Date();
  const limiar = new Date(agora.getTime() - RECONCILE_STALE_MS);

  const ativas = await prisma.subscription.findMany({
    where: {
      accountId,
      mpStatus: { in: ["authorized", "pending"] },
      mpPreapprovalId: { not: null },
      status: { not: SubscriptionStatus.CANCELADA },
      OR: [
        { ultimaReconciliacaoEm: null },
        { ultimaReconciliacaoEm: { lt: limiar } },
      ],
    },
    orderBy: { criadaEm: "desc" },
    take: 10,
    select: { id: true, status: true },
  });

  if (ativas.length === 0) return;

  const vigente =
    ativas.find((s) => s.status === SubscriptionStatus.ATIVA) ?? ativas[0];

  await reconciliarSubscriptionSeStale(vigente.id, {
    agora,
    timeoutMs: opts?.timeoutMs,
  });
}

export { IDADE_MIN_MS, IDADE_MAX_MS };
