/**
 * Reconciliação sob demanda do processo financeiro aberto via GET no MP.
 * Webhook continua sendo a fonte principal — isto só enriquece 409 / libera
 * quando o GET confirma estado terminal (nunca por decurso de tempo).
 */

import {
  FinancialProcessStatus,
  MetodoPagamento,
  SubscriptionStatus,
  type FinancialProcessClaim,
} from "@/generated/prisma/client";
import {
  bloquearAcessoSemCancelarAssinatura,
  encerrarPrimeiraCobrancaRecusada,
  encerrarTentativaAposFalha,
} from "@/lib/acesso-provisorio-server";
import {
  ehPrimeiraCobrancaAssinatura,
  ehRenovacaoAssinaturaAtiva,
} from "@/lib/assinatura-acesso";
import { pagamentoAcreditado } from "@/lib/mp-cobranca-status";
import {
  buscarPaymentMaisRecenteDaAssinaturaMp,
  cancelarPreapprovalMp,
  extrairCartaoDoPagamentoMp,
  payment,
  preapproval,
} from "@/lib/mercadopago";
import {
  encerrarClaim,
} from "@/lib/processo-financeiro/claim";
import {
  classificarEstadoProcessoAberto,
  montarProcessoAbertoInfo,
  type ProcessoAbertoInfo,
} from "@/lib/processo-financeiro/estado-aberto";
import { claimElegivelChecagemOrfao } from "@/lib/processo-financeiro/rules";
import { prisma } from "@/lib/prisma";

type PaymentMp = {
  id?: string | number;
  status?: string | null;
  status_detail?: string | null;
  date_created?: string | null;
  date_approved?: string | null;
  payment_method_id?: string | null;
  card?: { last_four_digits?: string | null } | null;
  payment_method?: { id?: string | null } | null;
};

type PreapprovalMp = {
  id?: string;
  status?: string | null;
  date_created?: string | null;
};

type GetMpResult<T> =
  | { kind: "ok"; data: T }
  | { kind: "not_found" }
  | { kind: "erro" };

export type ResolucaoProcessoAberto =
  | {
      outcome: "aberto";
      processo: ProcessoAbertoInfo;
      claim: FinancialProcessClaim | null;
    }
  | {
      outcome: "liberado";
      processo: ProcessoAbertoInfo;
    }
  | {
      outcome: "ativado";
      processo: ProcessoAbertoInfo;
      paymentId: string;
      /** true só na 1ª ativação deste payment (idempotente = false). */
      ativou: boolean;
      jaEstavaAtiva: boolean;
    }
  | {
      outcome: "sem_processo";
    };

function httpStatusMp(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const e = err as { status?: unknown; statusCode?: unknown };
  if (typeof e.status === "number") return e.status;
  if (typeof e.statusCode === "number") return e.statusCode;
  return undefined;
}

function recursoMpInexistente(err: unknown): boolean {
  const status = httpStatusMp(err);
  if (status === 404) return true;
  const msg =
    err && typeof err === "object" && "message" in err
      ? String((err as { message?: unknown }).message ?? "").toLowerCase()
      : "";
  return (
    msg.includes("not found") ||
    msg.includes("não encontrado") ||
    msg.includes("nao encontrado") ||
    msg.includes("resource not found")
  );
}

const subContextoSelect = {
  id: true,
  status: true,
  mpStatus: true,
  mpPreferenceId: true,
  mpPaymentId: true,
  mpPreapprovalId: true,
  metodoPagamento: true,
  proximaCobranca: true,
  renovaEm: true,
  criadaEm: true,
} as const;

async function carregarContextoAberto(accountId: string) {
  const claim = await prisma.financialProcessClaim.findFirst({
    where: { accountId, status: FinancialProcessStatus.ABERTO },
  });

  let sub = claim?.subscriptionId
    ? await prisma.subscription.findUnique({
        where: { id: claim.subscriptionId },
        select: subContextoSelect,
      })
    : null;

  // Preferência: Pix PENDENTE com paymentId (cobrança vive no Payment).
  if (!sub?.mpPaymentId) {
    const pixPendente = await prisma.subscription.findFirst({
      where: {
        accountId,
        status: SubscriptionStatus.PENDENTE,
        mpPaymentId: { not: null },
        OR: [
          { metodoPagamento: MetodoPagamento.PIX },
          { metodoPagamento: MetodoPagamento.BOLETO },
        ],
      },
      orderBy: { criadaEm: "desc" },
      select: subContextoSelect,
    });
    if (pixPendente) sub = pixPendente;
  }

  if (!sub) {
    sub = await prisma.subscription.findFirst({
      where: { accountId, status: SubscriptionStatus.PENDENTE },
      orderBy: { criadaEm: "desc" },
      select: subContextoSelect,
    });
  }

  return { claim, sub };
}

async function getPaymentMp(paymentId: string): Promise<GetMpResult<PaymentMp>> {
  try {
    const data = (await payment.get({ id: paymentId })) as PaymentMp;
    return { kind: "ok", data };
  } catch (err) {
    if (recursoMpInexistente(err)) {
      console.warn("[processo-financeiro] GET payment inexistente", {
        paymentId,
      });
      return { kind: "not_found" };
    }
    console.error("[processo-financeiro] GET payment falhou", {
      paymentId,
      err,
    });
    return { kind: "erro" };
  }
}

async function getPreapprovalMp(
  preapprovalId: string,
): Promise<GetMpResult<PreapprovalMp>> {
  try {
    const data = (await preapproval.get({ id: preapprovalId })) as PreapprovalMp;
    return { kind: "ok", data };
  } catch (err) {
    if (recursoMpInexistente(err)) {
      console.warn("[processo-financeiro] GET preapproval inexistente", {
        preapprovalId,
      });
      return { kind: "not_found" };
    }
    console.error("[processo-financeiro] GET preapproval falhou", {
      preapprovalId,
      err,
    });
    return { kind: "erro" };
  }
}

async function ativarSeAcreditado(opts: {
  accountId: string;
  subscriptionId: string;
  paymentData: PaymentMp;
  mpPreapprovalId?: string | null;
}): Promise<{ ok: boolean; ativou: boolean; jaEstavaAtiva: boolean }> {
  if (!pagamentoAcreditado(opts.paymentData)) {
    return { ok: false, ativou: false, jaEstavaAtiva: false };
  }

  const { ativarSubscriptionAposPagamentoAcreditado } = await import(
    "@/lib/ativar-subscription-acreditada"
  );
  const cartao = extrairCartaoDoPagamentoMp(opts.paymentData);
  const metodoId = (
    opts.paymentData.payment_method_id ??
    opts.paymentData.payment_method?.id ??
    ""
  )
    .toString()
    .toLowerCase();
  const ehPixOuBoleto =
    metodoId === "pix" || metodoId === "bolbradesco" || metodoId === "pec";
  const renovaEm = new Date();
  renovaEm.setMonth(renovaEm.getMonth() + 1);
  const paymentId = String(opts.paymentData.id ?? "");

  const { ativou, jaEstavaAtiva } =
    await ativarSubscriptionAposPagamentoAcreditado(
      opts.accountId,
      opts.subscriptionId,
      {
        mpPaymentId: paymentId,
        mpStatus: "accredited",
        // Não grava “pix” como bandeira de cartão nem dígitos de tentativa antiga.
        mpCardLastFour: ehPixOuBoleto ? null : cartao.lastFour,
        mpCardBrand: ehPixOuBoleto ? null : cartao.brand,
        mpPreapprovalId: opts.mpPreapprovalId,
        proximaCobranca: renovaEm,
        renovaEm,
      },
    );
  return { ok: true, ativou, jaEstavaAtiva };
}

async function liberarProcessoTerminal(opts: {
  accountId: string;
  claim: FinancialProcessClaim | null;
  subscriptionId: string | null;
  estado: "rejected" | "cancelled";
  mpStatus: string;
  paymentId: string | null;
  preapprovalId: string | null;
  preferenceId: string | null;
  desde: string | Date | null;
}): Promise<ResolucaoProcessoAberto> {
  if (opts.subscriptionId) {
    await encerrarTentativaAposFalha({
      accountId: opts.accountId,
      subscriptionId: opts.subscriptionId,
      mpStatus: opts.mpStatus,
      mpPaymentId: opts.paymentId,
      mpPreapprovalId: opts.preapprovalId,
    });
  } else if (opts.claim) {
    await encerrarClaim(
      opts.claim.id,
      opts.estado === "rejected"
        ? FinancialProcessStatus.FALHOU
        : FinancialProcessStatus.CANCELADO,
      {
        mpPaymentId: opts.paymentId,
        mpPreapprovalId: opts.preapprovalId,
        mpPreferenceId: opts.preferenceId,
      },
    );
  }

  return {
    outcome: "liberado",
    processo: montarProcessoAbertoInfo({
      estado: opts.estado,
      desde: opts.desde,
      claimId: opts.claim?.id,
      preferenceId: opts.preferenceId,
      paymentId: opts.paymentId,
      preapprovalId: opts.preapprovalId,
      subscriptionId: opts.subscriptionId,
    }),
  };
}

/**
 * Consulta o MP (GET) e classifica o processo aberto.
 * - rejected / cancelled / finished → fecha claim e libera nova tentativa
 * - recurso inexistente (404) → trata como terminal e libera
 * - approved + accredited → ativa (fluxo canônico)
 * - demais → retorna estado + ações (sem liberar)
 *
 * `liberarSemRecursoMp`: claim sem payment/preapproval (tentativa abandonada
 * antes da cobrança). Só deve ser true após o limiar de idade — nunca no
 * 409 síncrono sem gatilho de idade. Com IDs no MP, o GET roda sempre e
 * terminal libera independente desta flag.
 */
export async function resolverProcessoAbertoComMp(
  accountId: string,
  existing?: {
    preferenceId?: string | null;
    subscriptionId?: string | null;
    paymentId?: string | null;
    preapprovalId?: string | null;
  },
  opts?: {
    liberarSemRecursoMp?: boolean;
  },
): Promise<ResolucaoProcessoAberto> {
  const { claim, sub } = await carregarContextoAberto(accountId);

  let paymentId =
    existing?.paymentId ?? claim?.mpPaymentId ?? sub?.mpPaymentId ?? null;
  const preapprovalId =
    existing?.preapprovalId ??
    claim?.mpPreapprovalId ??
    sub?.mpPreapprovalId ??
    null;
  const preferenceId =
    existing?.preferenceId ??
    claim?.mpPreferenceId ??
    sub?.mpPreferenceId ??
    null;
  const subscriptionId =
    existing?.subscriptionId ?? claim?.subscriptionId ?? sub?.id ?? null;

  if (!claim && !sub && !paymentId && !preapprovalId) {
    return { outcome: "sem_processo" };
  }

  // Preapproval authorized sem mpPaymentId local: a cobrança (e a recusa)
  // vive no Payment — busca o mais recente no MP e persiste o ID.
  if (!paymentId && preapprovalId && subscriptionId) {
    const encontrado = await buscarPaymentMaisRecenteDaAssinaturaMp({
      accountId,
      subscriptionId,
      preapprovalId,
    });
    if (encontrado) {
      paymentId = encontrado.id;
      console.log(
        "[processo-financeiro] payment associado ao preapproval encontrado",
        { accountId, subscriptionId, preapprovalId, paymentId },
      );
    }
  }

  let paymentData: PaymentMp | null = null;
  let preapprovalData: PreapprovalMp | null = null;
  let paymentNotFound = false;
  let preapprovalNotFound = false;
  let paymentErro = false;
  let preapprovalErro = false;

  if (paymentId) {
    const r = await getPaymentMp(paymentId);
    if (r.kind === "ok") paymentData = r.data;
    else if (r.kind === "not_found") paymentNotFound = true;
    else paymentErro = true;
  }
  if (preapprovalId) {
    const r = await getPreapprovalMp(preapprovalId);
    if (r.kind === "ok") preapprovalData = r.data;
    else if (r.kind === "not_found") preapprovalNotFound = true;
    else preapprovalErro = true;
  }

  const desde =
    paymentData?.date_created ??
    preapprovalData?.date_created ??
    claim?.iniciadoEm ??
    sub?.criadaEm ??
    null;

  // Recurso(s) cobrável(is) inexistente(s) no MP → terminal (órfão).
  const semRecursoCobravel = !paymentId && !preapprovalId;
  const todosRecursosInexistentes =
    (paymentId ? paymentNotFound : true) &&
    (preapprovalId ? preapprovalNotFound : true) &&
    !semRecursoCobravel;

  if (
    todosRecursosInexistentes ||
    (opts?.liberarSemRecursoMp && semRecursoCobravel)
  ) {
    return liberarProcessoTerminal({
      accountId,
      claim,
      subscriptionId,
      estado: "cancelled",
      mpStatus: "not_found",
      paymentId,
      preapprovalId,
      preferenceId,
      desde,
    });
  }

  // GET com erro de rede e sem dado útil → não libera (mantém aberto).
  if (
    (paymentId && paymentErro && !paymentData) ||
    (preapprovalId && preapprovalErro && !preapprovalData && !paymentData)
  ) {
    if (!paymentData && !preapprovalData) {
      const processo = montarProcessoAbertoInfo({
        estado: classificarEstadoProcessoAberto(sub?.mpStatus, null),
        desde,
        claimId: claim?.id,
        preferenceId,
        paymentId,
        preapprovalId,
        subscriptionId,
      });
      return { outcome: "aberto", processo, claim };
    }
  }

  // Prioridade: payment (estado da cobrança) > preapproval > local.
  const statusBruto =
    paymentData?.status ??
    preapprovalData?.status ??
    (paymentNotFound || preapprovalNotFound ? null : sub?.mpStatus) ??
    null;
  const statusDetail = paymentData?.status_detail ?? null;
  const estado = classificarEstadoProcessoAberto(statusBruto, statusDetail);

  // Atualiza mpStatus local com o que o GET trouxe (reconciliação).
  // Sempre persiste mpPaymentId quando descobrimos o payment no MP.
  if (subscriptionId && (statusBruto || paymentId)) {
    const mpStatusPersistir =
      paymentData && pagamentoAcreditado(paymentData)
        ? "accredited"
        : paymentData
          ? (statusDetail ?? statusBruto)
          : statusBruto;
    await prisma.subscription.updateMany({
      where: { id: subscriptionId, accountId },
      data: {
        ...(mpStatusPersistir ? { mpStatus: mpStatusPersistir } : {}),
        ...(paymentId ? { mpPaymentId: paymentId } : {}),
        ...(preapprovalId ? { mpPreapprovalId: preapprovalId } : {}),
      },
    });
  }

  if (
    paymentData &&
    subscriptionId &&
    pagamentoAcreditado(paymentData)
  ) {
    const ativacao = await ativarSeAcreditado({
      accountId,
      subscriptionId,
      paymentData,
      mpPreapprovalId: preapprovalId,
    });
    if (claim) {
      await encerrarClaim(claim.id, FinancialProcessStatus.CONCLUIDO, {
        subscriptionId,
        mpPaymentId: paymentId,
        mpPreapprovalId: preapprovalId,
        mpPreferenceId: preferenceId,
      });
    }
    return {
      outcome: "ativado",
      paymentId: String(paymentData.id ?? paymentId),
      ativou: ativacao.ativou,
      jaEstavaAtiva: ativacao.jaEstavaAtiva,
      processo: montarProcessoAbertoInfo({
        estado: "approved",
        desde,
        claimId: claim?.id,
        preferenceId,
        paymentId,
        preapprovalId,
        subscriptionId,
      }),
    };
  }

  // Recusa do Payment: 1ª cobrança → encerra tentativa; renovação ATIVA → recycling.
  if (estado === "rejected" && paymentData && subscriptionId) {
    const subCobranca = sub ?? (await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: {
        status: true,
        mpStatus: true,
        proximaCobranca: true,
        renovaEm: true,
      },
    }));

    const mpStatusRecusa = statusDetail ?? statusBruto ?? "rejected";

    if (subCobranca && ehRenovacaoAssinaturaAtiva(subCobranca)) {
      // Renovação ATIVA: MP retenta — recycling (Account permanece ATIVO).
      await bloquearAcessoSemCancelarAssinatura(
        accountId,
        subscriptionId,
        "recycling",
        paymentId ?? undefined,
      );
      return {
        outcome: "aberto",
        processo: montarProcessoAbertoInfo({
          estado: "recycling",
          desde,
          claimId: claim?.id,
          preferenceId,
          paymentId,
          preapprovalId,
          subscriptionId,
        }),
        claim,
      };
    }

    if (subCobranca && ehPrimeiraCobrancaAssinatura(subCobranca)) {
      await encerrarPrimeiraCobrancaRecusada({
        accountId,
        subscriptionId,
        mpStatus: mpStatusRecusa,
        mpPaymentId: paymentId,
        mpPreapprovalId: preapprovalId,
      });
      if (claim) {
        await encerrarClaim(claim.id, FinancialProcessStatus.FALHOU, {
          subscriptionId,
          mpPaymentId: paymentId,
          mpPreapprovalId: preapprovalId,
          mpPreferenceId: preferenceId,
        });
      }
      return {
        outcome: "liberado",
        processo: montarProcessoAbertoInfo({
          estado: "rejected",
          desde,
          claimId: claim?.id,
          preferenceId,
          paymentId,
          preapprovalId,
          subscriptionId,
        }),
      };
    }

    if (preapprovalId) {
      try {
        await cancelarPreapprovalMp(preapprovalId);
      } catch (err) {
        console.error(
          "[processo-financeiro] cancelar PA após recusa falhou",
          { preapprovalId, err },
        );
      }
    }
    await liberarProcessoTerminal({
      accountId,
      claim,
      subscriptionId,
      estado: "rejected",
      mpStatus: mpStatusRecusa,
      paymentId,
      preapprovalId,
      preferenceId,
      desde,
    });
    return {
      outcome: "liberado",
      processo: montarProcessoAbertoInfo({
        estado: "rejected",
        desde,
        claimId: claim?.id,
        preferenceId,
        paymentId,
        preapprovalId,
        subscriptionId,
      }),
    };
  }

  if (estado === "rejected" || estado === "cancelled") {
    return liberarProcessoTerminal({
      accountId,
      claim,
      subscriptionId,
      estado,
      mpStatus: statusDetail ?? statusBruto ?? estado,
      paymentId,
      preapprovalId,
      preferenceId,
      desde,
    });
  }

  // Sem IDs MP e claim órfão — não libera por tempo; classifica como desconhecido.
  const processo = montarProcessoAbertoInfo({
    estado,
    desde,
    claimId: claim?.id,
    preferenceId,
    paymentId,
    preapprovalId,
    subscriptionId,
  });

  return { outcome: "aberto", processo, claim };
}

/**
 * Reconcilia claim ABERTO via GET no MP ao adquirir / anexar.
 *
 * - Com payment/preapproval: SEMPRE consulta o MP. Terminal (rejected /
 *   cancelled / finished / 404) encerra na hora e libera nova tentativa.
 * - Sem recurso cobrável (checkout abandonado): só libera após o limiar de
 *   idade (`CLAIM_ORFAO_IDADE_MINUTOS`), ainda assim via GET com
 *   `liberarSemRecursoMp` — nunca por tempo puro.
 * - Mantém bloqueio se o recurso estiver vivo (pending / in_process /
 *   recycling / authorized sem cobrança acreditada).
 *
 * Retorna `true` quando não há mais claim aberto bloqueando nova aquisição.
 */
export async function reconciliarClaimOrfaoSeElegivel(
  accountId: string,
): Promise<boolean> {
  const claim = await prisma.financialProcessClaim.findFirst({
    where: { accountId, status: FinancialProcessStatus.ABERTO },
    select: { id: true, iniciadoEm: true },
  });
  if (!claim) return true;

  // Idade só autoriza fechar tentativa sem IDs no MP; recurso terminal
  // libera independente do tempo.
  const liberarSemRecursoMp = claimElegivelChecagemOrfao(claim.iniciadoEm);

  const resolvido = await resolverProcessoAbertoComMp(accountId, undefined, {
    liberarSemRecursoMp,
  });

  if (
    resolvido.outcome === "liberado" ||
    resolvido.outcome === "sem_processo" ||
    resolvido.outcome === "ativado"
  ) {
    console.log("[processo-financeiro] claim aberto reconciliado", {
      accountId,
      claimId: claim.id,
      outcome: resolvido.outcome,
      liberarSemRecursoMp,
    });
    return true;
  }

  return false;
}

/**
 * Cancela tentativa em voo (pending / in_process).
 * - Cancela preapproval (se houver) e payment pendente no MP
 * - Faz GET para CONFIRMAR cancelled antes de fechar o claim
 * - Se GET retornar approved/accredited → NÃO cancela, ativa
 * - Recycling: recusa (sem opção de cancelar)
 */
export async function cancelarTentativaProcessoAberto(
  accountId: string,
): Promise<
  | { ok: true; outcome: "cancelado"; processo: ProcessoAbertoInfo }
  | { ok: true; outcome: "ativado"; processo: ProcessoAbertoInfo; paymentId: string }
  | { ok: false; error: string; processo?: ProcessoAbertoInfo }
> {
  const resolvido = await resolverProcessoAbertoComMp(accountId);

  if (resolvido.outcome === "sem_processo" || resolvido.outcome === "liberado") {
    return {
      ok: true,
      outcome: "cancelado",
      processo:
        resolvido.outcome === "liberado"
          ? resolvido.processo
          : montarProcessoAbertoInfo({ estado: "cancelled" }),
    };
  }

  if (resolvido.outcome === "ativado") {
    return {
      ok: true,
      outcome: "ativado",
      processo: resolvido.processo,
      paymentId: resolvido.paymentId,
    };
  }

  const { processo } = resolvido;

  if (processo.estado === "recycling") {
    return {
      ok: false,
      error:
        "O Mercado Pago ainda está tentando cobrar. Aguarde a retentativa — não é possível cancelar agora.",
      processo,
    };
  }

  if (processo.estado === "approved") {
    return {
      ok: false,
      error:
        "O pagamento já foi aprovado e não pode ser cancelado. Aguarde a confirmação.",
      processo,
    };
  }

  if (
    processo.estado !== "pending" &&
    processo.estado !== "in_process" &&
    processo.estado !== "desconhecido"
  ) {
    return {
      ok: false,
      error: "Esta tentativa não pode ser cancelada neste momento.",
      processo,
    };
  }

  const paymentId = processo.paymentId;
  const preapprovalId = processo.preapprovalId;

  // 1. Cancelar no MP (payment primeiro se existir — pending/in_process).
  if (paymentId) {
    try {
      await payment.cancel({ id: paymentId });
      console.log("[processo-financeiro] payment.cancel enviado", { paymentId });
    } catch (err) {
      // Pode já ter virado approved entre o GET e o cancel — verificar abaixo.
      console.error("[processo-financeiro] payment.cancel falhou", {
        paymentId,
        err,
      });
    }
  }

  if (preapprovalId) {
    try {
      await cancelarPreapprovalMp(preapprovalId);
    } catch (err) {
      console.error("[processo-financeiro] preapproval.cancel falhou", {
        preapprovalId,
        err,
      });
    }
  }

  // 2. NOVO GET para confirmar cancelled (nunca liberar só pelo PUT/cancel).
  let paymentConfirm: PaymentMp | null = null;
  let preapprovalConfirm: PreapprovalMp | null = null;

  if (paymentId) {
    const r = await getPaymentMp(paymentId);
    if (r.kind === "ok") paymentConfirm = r.data;
  }
  if (preapprovalId) {
    const r = await getPreapprovalMp(preapprovalId);
    if (r.kind === "ok") preapprovalConfirm = r.data;
  }

  if (paymentConfirm && pagamentoAcreditado(paymentConfirm)) {
    if (processo.subscriptionId) {
      await ativarSeAcreditado({
        accountId,
        subscriptionId: processo.subscriptionId,
        paymentData: paymentConfirm,
        mpPreapprovalId: preapprovalId,
      });
      if (processo.claimId) {
        await encerrarClaim(processo.claimId, FinancialProcessStatus.CONCLUIDO, {
          subscriptionId: processo.subscriptionId,
          mpPaymentId: paymentId,
          mpPreapprovalId: preapprovalId,
          mpPreferenceId: processo.preferenceId,
        });
      }
    }
    return {
      ok: true,
      outcome: "ativado",
      paymentId: String(paymentConfirm.id ?? paymentId),
      processo: montarProcessoAbertoInfo({
        ...processo,
        estado: "approved",
        desde: paymentConfirm.date_created ?? processo.desde,
      }),
    };
  }

  const payStatus = (paymentConfirm?.status ?? "").toLowerCase();
  const paStatus = (preapprovalConfirm?.status ?? "").toLowerCase();

  const paymentCancelled =
    !paymentId ||
    payStatus === "cancelled" ||
    payStatus === "canceled" ||
    payStatus === "rejected" ||
    payStatus === "finished";

  const preapprovalCancelled =
    !preapprovalId ||
    paStatus === "cancelled" ||
    paStatus === "canceled";

  // Se havia payment approved (sem accredited ainda) — não liberar.
  if (payStatus === "approved") {
    return {
      ok: false,
      error:
        "O pagamento foi aprovado no Mercado Pago e não pode ser cancelado. Aguarde a confirmação.",
      processo: montarProcessoAbertoInfo({
        ...processo,
        estado: "approved",
        desde: paymentConfirm?.date_created ?? processo.desde,
      }),
    };
  }

  if (!paymentCancelled || !preapprovalCancelled) {
    return {
      ok: false,
      error:
        "Ainda não confirmamos o cancelamento no Mercado Pago. Aguarde alguns instantes e tente de novo.",
      processo: montarProcessoAbertoInfo({
        estado: classificarEstadoProcessoAberto(
          paymentConfirm?.status ?? preapprovalConfirm?.status,
          paymentConfirm?.status_detail,
        ),
        desde: paymentConfirm?.date_created ?? processo.desde,
        claimId: processo.claimId,
        preferenceId: processo.preferenceId,
        paymentId,
        preapprovalId,
        subscriptionId: processo.subscriptionId,
      }),
    };
  }

  // 3. Cancelled confirmado via GET → fecha claim e libera.
  if (processo.subscriptionId) {
    await encerrarTentativaAposFalha({
      accountId,
      subscriptionId: processo.subscriptionId,
      mpStatus: "canceled",
      mpPaymentId: paymentId,
      mpPreapprovalId: preapprovalId,
    });
  } else if (processo.claimId) {
    await encerrarClaim(processo.claimId, FinancialProcessStatus.CANCELADO, {
      mpPaymentId: paymentId,
      mpPreapprovalId: preapprovalId,
      mpPreferenceId: processo.preferenceId,
    });
  }

  return {
    ok: true,
    outcome: "cancelado",
    processo: montarProcessoAbertoInfo({
      estado: "cancelled",
      desde: processo.desde,
      claimId: processo.claimId,
      preferenceId: processo.preferenceId,
      paymentId,
      preapprovalId,
      subscriptionId: processo.subscriptionId,
    }),
  };
}
