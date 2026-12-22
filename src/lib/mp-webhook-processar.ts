import {
  AccountStatus,
  PaymentAttemptStatus,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import {
  dadosLimparAcessoProvisorio,
  preapprovalNaoDeveRebaixarMpStatus,
  subscriptionAceitaAtualizacaoPreapproval,
} from "@/lib/acesso-provisorio";
import { abrirAcessoProvisorioCartao } from "@/lib/acesso-provisorio-franquia-server";
import {
  bloquearAcessoSemCancelarAssinatura,
  encerrarPrimeiraCobrancaRecusada,
  encerrarTentativaAposFalha,
  recusarCobrancaCartaoLocal,
  removerAcessoProvisorio,
} from "@/lib/acesso-provisorio-server";
import {
  ehPrimeiraCobrancaAssinatura,
  ehRenovacaoAssinaturaAtiva,
} from "@/lib/assinatura-acesso";
import { ativarSubscriptionAposPagamentoAcreditado } from "@/lib/ativar-subscription-acreditada";
import {
  billingE2eStubAtivo,
  e2eStubGetPayment,
  e2eStubGetPreapproval,
} from "@/lib/billing-e2e-stub";
import {
  enviarEmailAssinaturaCancelada,
  enviarEmailPagamentoRecusado,
} from "@/lib/email";
import {
  cobraEmRetry,
  ehValidacaoCartaoMp,
  mpStatusRecusaCobranca,
  pagamentoAcreditado,
} from "@/lib/mp-cobranca-status";
import {
  extrairCartaoDoPagamentoMp,
  buscarPaymentMaisRecenteDaAssinaturaMp,
  cancelarPreapprovalMp,
  consultarCobrancaMaisRecenteDoPreapproval,
  invoice,
  mensagemRecusaMp,
  payment,
  preapproval,
} from "@/lib/mercadopago";
import {
  aplicarUpgradeAcreditado,
  efetivarDowngradeNaRenovacao,
  reverterUpgradeRecusado,
} from "@/lib/mudanca-plano-server";
import { aplicarStatusCompraFerramentaPorPayment } from "@/lib/ferramentas-pagamento";
import { aplicarStatusLinkPorPayment, parseExternalRefLink } from "@/lib/checkout-link";
import { parseExternalRefFerramenta } from "@/lib/ferramentas";
import {
  aplicarStatusContratoPorPayment,
  aplicarStatusContratoPorPreapproval,
} from "@/lib/servicos-pagamento";
import { parseExternalRefServico } from "@/lib/servicos-plataforma";
import {
  tentarAplicarPacotePorPagamento,
  tentarReverterPacotePorPagamento,
} from "@/lib/pacotes-compra-server";
import { atualizarTentativaAposWebhook, garantirTentativaCartaoAcreditada } from "@/lib/payment-attempt";
import { posAtivacaoAcreditada } from "@/lib/pos-ativacao-acreditada";
import { logErro, logInfo } from "@/lib/log-estruturado";
import { prisma } from "@/lib/prisma";
import { efetivarCancelamentosPacotesNaRenovacao } from "@/lib/reconciliacao-pacotes";
import { efetivarTrocaMetodoAgendada } from "@/lib/troca-metodo-pagamento";
import { respeitarCortesiaAte } from "@/lib/cortesia";

function parseExternalRef(externalRef: string | undefined | null) {
  if (!externalRef) return null;
  const [accountId, subscriptionId] = externalRef.split("|");
  if (!accountId || !subscriptionId) return null;
  return { accountId, subscriptionId };
}

type RefsAssinatura = { accountId: string; subscriptionId: string };

/**
 * Resolução canônica e determinística: o authorized_payment / payment do MP
 * referencia o preapproval_id. Match direto em mpPreapprovalId (indexado).
 * Prefere tentativa viva (PENDENTE/ATIVA); senão, a mais recente.
 */
async function resolverRefsPorPreapprovalId(
  preapprovalId: string | null | undefined,
): Promise<RefsAssinatura | null> {
  const id = (preapprovalId ?? "").trim();
  if (!id) return null;

  const viva = await prisma.subscription.findFirst({
    where: {
      mpPreapprovalId: id,
      status: {
        in: [SubscriptionStatus.PENDENTE, SubscriptionStatus.ATIVA],
      },
    },
    orderBy: { criadaEm: "desc" },
    select: { id: true, accountId: true },
  });
  if (viva) {
    return { accountId: viva.accountId, subscriptionId: viva.id };
  }

  const qualquer = await prisma.subscription.findFirst({
    where: { mpPreapprovalId: id },
    orderBy: { criadaEm: "desc" },
    select: { id: true, accountId: true },
  });
  if (!qualquer) return null;
  return { accountId: qualquer.accountId, subscriptionId: qualquer.id };
}

/**
 * Preferência: PaymentAttempt.mpPaymentId → Subscription.
 */
async function resolverRefsPorPaymentAttempt(
  paymentId: string,
): Promise<RefsAssinatura | null> {
  const attempt = await prisma.paymentAttempt.findFirst({
    where: { mpPaymentId: paymentId },
    orderBy: { criadaEm: "desc" },
    select: {
      subscriptionId: true,
      subscription: { select: { accountId: true } },
    },
  });
  if (!attempt?.subscription?.accountId) return null;
  return {
    accountId: attempt.subscription.accountId,
    subscriptionId: attempt.subscriptionId,
  };
}

/**
 * FALLBACK: payments sem preapproval_id e sem external_reference.
 * Busca candidata cujo payment mais recente no MP é exatamente este ID.
 */
async function resolverRefsPorPaymentIdMp(
  paymentId: string,
): Promise<RefsAssinatura | null> {
  const viaAttempt = await resolverRefsPorPaymentAttempt(paymentId);
  if (viaAttempt) return viaAttempt;

  const candidatas = await prisma.subscription.findMany({
    where: {
      status: {
        in: [SubscriptionStatus.PENDENTE, SubscriptionStatus.ATIVA],
      },
      mpPreapprovalId: { not: null },
      OR: [{ mpPaymentId: null }, { mpPaymentId: paymentId }],
    },
    select: {
      id: true,
      accountId: true,
      mpPreapprovalId: true,
    },
    orderBy: { criadaEm: "desc" },
    take: 40,
  });

  for (const sub of candidatas) {
    const encontrado = await buscarPaymentMaisRecenteDaAssinaturaMp({
      accountId: sub.accountId,
      subscriptionId: sub.id,
      preapprovalId: sub.mpPreapprovalId,
    });
    if (encontrado?.id === paymentId) {
      return { accountId: sub.accountId, subscriptionId: sub.id };
    }
  }
  return null;
}

/** Extrai preapproval_id do Payment MP (campo raiz ou metadata). */
function extrairPreapprovalIdDoPayment(data: {
  preapproval_id?: string | number | null;
  metadata?: Record<string, unknown> | null;
}): string | null {
  if (data.preapproval_id != null && String(data.preapproval_id).trim()) {
    return String(data.preapproval_id).trim();
  }
  const meta = data.metadata;
  if (!meta || typeof meta !== "object") return null;
  const raw =
    meta.preapproval_id ?? meta.preapprovalId ?? meta.subscription_id;
  if (raw == null || !String(raw).trim()) return null;
  return String(raw).trim();
}

function preapprovalCancelado(status?: string | null): boolean {
  const s = (status ?? "").toLowerCase();
  return s === "cancelled" || s === "canceled";
}

type PaymentMp = {
  id?: string | number;
  status?: string | null;
  status_detail?: string | null;
  operation_type?: string | null;
  transaction_amount?: number | null;
  installments?: number | null;
  external_reference?: string | null;
  preapproval_id?: string | number | null;
  metadata?: Record<string, unknown> | null;
  payment_method_id?: string | null;
  date_approved?: string | null;
  date_created?: string | null;
  card?: { last_four_digits?: string | null } | null;
  payment_method?: { id?: string | null } | null;
};

async function notificarAssinaturaCancelada(
  accountId: string,
  subscriptionId: string,
) {
  try {
    const accountData = await prisma.account.findUnique({
      where: { id: accountId },
      select: { email: true, nome: true },
    });
    const subData = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      include: { plan: true },
    });
    if (!accountData || !subData) return;

    await enviarEmailAssinaturaCancelada({
      para: accountData.email,
      nome: accountData.nome,
      nomePlano: subData.plan.nome,
      motivo:
        "A assinatura foi cancelada automaticamente após tentativas de cobrança sem sucesso.",
    });
  } catch (emailError) {
    logErro("mp.webhook.email_cancelamento_falhou", {
      accountId,
      subscriptionId,
      erro:
        emailError instanceof Error
          ? emailError.message
          : String(emailError),
    });
  }
}

async function notificarPagamentoRecusado(
  accountId: string,
  subscriptionId: string,
  mpStatus: string,
) {
  try {
    const accountData = await prisma.account.findUnique({
      where: { id: accountId },
      select: { email: true, nome: true },
    });
    const subData = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: {
        metodoPagamento: true,
        plan: { select: { nome: true } },
      },
    });
    if (!accountData || !subData) return;

    await enviarEmailPagamentoRecusado({
      para: accountData.email,
      nome: accountData.nome,
      nomePlano: subData.plan.nome,
      metodoPagamento: subData.metodoPagamento,
      motivo: mensagemRecusaMp(mpStatus),
    });
  } catch (emailError) {
    logErro("mp.webhook.email_recusa_falhou", {
      accountId,
      subscriptionId,
      erro:
        emailError instanceof Error
          ? emailError.message
          : String(emailError),
    });
  }
}

async function handleSubscriptionPreapproval(preapprovalId: string) {
  const data = billingE2eStubAtivo()
    ? (() => {
        const stub = e2eStubGetPreapproval(preapprovalId);
        if (!stub) {
          throw new Error(`[e2e-stub] preapproval ausente: ${preapprovalId}`);
        }
        return stub;
      })()
    : await preapproval.get({ id: preapprovalId });

  const contratoId = parseExternalRefServico(
    data.external_reference != null ? String(data.external_reference) : null,
  );
  if (contratoId) {
    const aplicada = await aplicarStatusContratoPorPreapproval({
      preapprovalId,
      status: data.status,
      nextPaymentDate:
        data.next_payment_date != null ? String(data.next_payment_date) : null,
      externalReference:
        data.external_reference != null ? String(data.external_reference) : null,
    });
    if (aplicada) {
      logInfo("mp.webhook.contrato_servico_preapproval", {
        preapprovalId,
        contratoId,
        status: data.status,
      });
    }
    return;
  }

  const refs = parseExternalRef(data.external_reference);
  if (!refs) return;

  const { accountId, subscriptionId } = refs;
  const status = data.status;

  if (status === "authorized") {
    const atual = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: {
        status: true,
        mpStatus: true,
        mpPaymentId: true,
        mpPreapprovalId: true,
        proximaCobranca: true,
        renovaEm: true,
        cortesiaAte: true,
      },
    });

    // CANCELADA / PreApproval cancelled é terminal — nunca reativar nem gravar IDs.
    if (
      !atual ||
      !subscriptionAceitaAtualizacaoPreapproval(atual)
    ) {
      console.log(
        `[webhook MP] Preapproval authorized ignorado (subscription terminal) — account ${accountId}`,
      );
      return;
    }

    // Bug 3: já accredited + update sem novo payment → NUNCA rebaixar.
    if (preapprovalNaoDeveRebaixarMpStatus(atual.mpStatus)) {
      const patchDatas: {
        mpPreapprovalId: string;
        proximaCobranca?: Date;
        renovaEm?: Date;
      } = { mpPreapprovalId: preapprovalId };
      if (data.next_payment_date) {
        const datas = respeitarCortesiaAte(atual.cortesiaAte, {
          proximaCobranca: new Date(data.next_payment_date),
          renovaEm: new Date(data.next_payment_date),
        });
        patchDatas.proximaCobranca = datas.proximaCobranca;
        patchDatas.renovaEm = datas.renovaEm;
      }
      await prisma.subscription.update({
        where: { id: subscriptionId },
        data: patchDatas,
      });
      console.log(
        `[webhook MP] Preapproval authorized ignorado (mpStatus accredited preservado) — account ${accountId}`,
        { subscriptionId, preapprovalId },
      );
      return;
    }

    // Metadados + acesso provisório (franquia de tentativas). NÃO ativa conta.
    // PreApproval authorized pode coexistir com payment cc_rejected_* — checar fatura.
    const cobranca =
      await consultarCobrancaMaisRecenteDoPreapproval(preapprovalId);
    if (cobranca.ok && cobranca.encontrada && cobranca.recusada) {
      const mpStatus = mpStatusRecusaCobranca(
        cobranca.paymentStatus,
        cobranca.statusDetail,
      );
      await recusarCobrancaCartaoLocal({
        accountId,
        subscriptionId,
        mpStatus,
        mpPaymentId: cobranca.paymentId,
        mpPreapprovalId: preapprovalId,
        encerrarPrimeiraCobranca: ehPrimeiraCobrancaAssinatura(atual),
      });
      console.log(
        `[webhook MP] Preapproval authorized com cobrança recusada — provisório NÃO aberto — account ${accountId}`,
        { subscriptionId, preapprovalId, mpStatus },
      );
      return;
    }

    const updateData: {
      mpPreapprovalId: string;
      mpStatus: string;
      proximaCobranca?: Date;
      renovaEm?: Date;
    } = {
      mpPreapprovalId: preapprovalId,
      mpStatus: "authorized",
    };

    const atualCortesia = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: { cortesiaAte: true },
    });

    if (data.next_payment_date) {
      const datas = respeitarCortesiaAte(atualCortesia?.cortesiaAte, {
        proximaCobranca: new Date(data.next_payment_date),
        renovaEm: new Date(data.next_payment_date),
      });
      updateData.proximaCobranca = datas.proximaCobranca;
      updateData.renovaEm = datas.renovaEm;
    }

    await prisma.subscription.update({
      where: { id: subscriptionId },
      data: updateData,
    });

    // GET falhou ou ainda sem payment: fail-open (cobrança pode demorar).
    const aberto = await abrirAcessoProvisorioCartao({
      accountId,
      subscriptionId,
      motivo: "checkout",
    });

    console.log(
      `[webhook MP] Preapproval authorized (acesso provisório${aberto.abriu ? " iniciado" : " inalterado"}) — account ${accountId}`,
    );
    return;
  }

  if (preapprovalCancelado(status)) {
    const atual = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: {
        status: true,
        mpStatus: true,
        mpPreapprovalId: true,
        mpPaymentId: true,
        trocaMetodoAgendadaPara: true,
      },
    });

    // Idempotência: já cancelada e PreApproval já refletido (mpStatus cancelled)
    // OU já CANCELADA com pagamento accredited (cancel pelo dashboard preserva accredited).
    if (atual?.status === SubscriptionStatus.CANCELADA) {
      const mp = (atual.mpStatus ?? "").toLowerCase();
      if (preapprovalCancelado(atual.mpStatus) || mp === "accredited") {
        await removerAcessoProvisorio(subscriptionId);
        console.log(
          `[webhook MP] Preapproval cancel já processado — account ${accountId}`,
        );
        return;
      }
    }

    // Órfão / troca de método: PA cancelado não é mais o ponteiro vigente.
    // CARTÃO→PIX limpa mpPreapprovalId antes de cancelar no MP; o webhook
    // NÃO pode gravar CANCELADA num plano que continua ATIVO.
    const ponteiroLocal = atual?.mpPreapprovalId?.trim() || null;
    if (
      atual &&
      (atual.status === SubscriptionStatus.ATIVA ||
        atual.status === SubscriptionStatus.PENDENTE) &&
      ponteiroLocal !== preapprovalId
    ) {
      console.log(
        "[webhook MP] Preapproval cancelled órfão/troca-método — sem CANCELADA",
        {
          accountId,
          orfaoId: preapprovalId,
          ponteiroLocal,
          subscriptionStatus: atual.status,
        },
      );
      return;
    }

    // Órfão: conta tem outro PreApproval vigente — NÃO cancelar a conta.
    const vigente = await prisma.subscription.findFirst({
      where: {
        accountId,
        status: {
          in: [SubscriptionStatus.ATIVA, SubscriptionStatus.PENDENTE],
        },
        mpPreapprovalId: { not: null },
      },
      orderBy: { criadaEm: "desc" },
      select: { id: true, mpPreapprovalId: true },
    });

    if (
      vigente?.mpPreapprovalId &&
      vigente.mpPreapprovalId !== preapprovalId
    ) {
      console.log(
        "[webhook MP] Preapproval órfão cancelled — sem alterar conta",
        {
          accountId,
          orfaoId: preapprovalId,
          vigenteId: vigente.mpPreapprovalId,
          subscriptionRef: subscriptionId,
        },
      );
      if (subscriptionId !== vigente.id) {
        await encerrarTentativaAposFalha({
          accountId,
          subscriptionId,
          mpStatus: "canceled",
          mpPreapprovalId: preapprovalId,
        });
      }
      return;
    }

    // Já tinha pagamento acreditado (cancelamento de plano pago) — preserva período e mpStatus.
    const jaFoiPago = (atual?.mpStatus ?? "").toLowerCase() === "accredited";

    if (jaFoiPago) {
      // Troca de método: PA cancelado no MP é esperado (ex.: CARTÃO→PIX).
      // Plano segue ATIVO — só o método muda. Não gravar CANCELADA.
      if (atual && atual.trocaMetodoAgendadaPara !== null) {
        const metodoNovo = atual.trocaMetodoAgendadaPara;
        await prisma.subscription.update({
          where: { id: subscriptionId },
          data: {
            mpPreapprovalId: null,
            trocaMetodoAgendadaPara: null,
            metodoPagamento: metodoNovo,
          },
        });
        console.log(
          "[webhook MP] Preapproval cancelled — troca de método efetivada, Subscription mantida ATIVA",
          { subscriptionId, metodoNovo },
        );
        return;
      }

      if (atual?.status !== SubscriptionStatus.CANCELADA) {
        await prisma.subscription.update({
          where: { id: subscriptionId },
          data: {
            status: SubscriptionStatus.CANCELADA,
            canceladaEm: new Date(),
            ...dadosLimparAcessoProvisorio(),
          },
        });
      } else {
        await removerAcessoProvisorio(subscriptionId);
      }
      // Não sobrescreve mpStatus accredited; Account fica a cargo do sync de período.
      console.log(
        `[webhook MP] Preapproval canceled — plano pago preservado (accredited) — account ${accountId}`,
      );
      return;
    }

    await encerrarTentativaAposFalha({
      accountId,
      subscriptionId,
      mpStatus: "canceled",
      mpPreapprovalId: preapprovalId,
      mpPaymentId: atual?.mpPaymentId,
    });

    await prisma.account.update({
      where: { id: accountId },
      data: { status: AccountStatus.CANCELADO },
    });
    await notificarAssinaturaCancelada(accountId, subscriptionId);
    console.log(
      `[webhook MP] Preapproval canceled pelo MP — account ${accountId}`,
    );
    return;
  }

  if (status === "paused") {
    await prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        status: SubscriptionStatus.VENCIDA,
        mpPreapprovalId: preapprovalId,
        mpStatus: status,
      },
    });
    await prisma.account.updateMany({
      where: { id: accountId, status: AccountStatus.ATIVO },
      data: { status: AccountStatus.VENCIDO },
    });
    console.log(`[webhook MP] Preapproval paused — account ${accountId}`);
  }
}

async function handleSubscriptionAuthorizedPayment(
  authorizedPaymentId: string,
) {
  const invoiceData = await invoice.get({ id: authorizedPaymentId });

  const preapprovalId =
    invoiceData.preapproval_id != null
      ? String(invoiceData.preapproval_id).trim()
      : "";

  let preapprovalData: {
    external_reference?: string | null;
    next_payment_date?: string;
  } | null = null;
  if (preapprovalId) {
    try {
      preapprovalData = await preapproval.get({ id: preapprovalId });
    } catch (err) {
      logErro("mp.webhook.preapproval_get_falhou", {
        preapprovalId,
        erro: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // 1) Canônico: match direto por mpPreapprovalId (determinístico, O(1)).
  let refs = await resolverRefsPorPreapprovalId(preapprovalId || null);

  // 2) Fallback: external_reference da fatura ou do PreApproval.
  if (!refs) {
    refs = parseExternalRef(invoiceData.external_reference);
  }
  if (!refs && preapprovalData) {
    refs = parseExternalRef(preapprovalData.external_reference);
  }

  const nextPaymentDate = preapprovalData?.next_payment_date;

  if (!refs) {
    console.log(
      "[webhook MP] Authorized payment sem subscription resolvida",
      {
        authorizedPaymentId,
        preapprovalId: preapprovalId || null,
        external_reference: invoiceData.external_reference ?? null,
      },
    );
    return;
  }

  const { accountId, subscriptionId } = refs;
  const invoiceStatus = (invoiceData.status ?? "").toLowerCase();
  const paymentIdRaw = invoiceData.payment?.id;
  const paymentId =
    paymentIdRaw != null ? String(paymentIdRaw) : undefined;

  // Fatura em recycling / waiting — NÃO cancela; marca mpStatus e mantém
  // Account ATIVO (MP ainda retenta). VENCIDO só em recusa terminal.
  if (
    invoiceStatus === "recycling" ||
    invoiceStatus === "waiting for gateway" ||
    invoiceStatus === "waiting_for_gateway"
  ) {
    const mpStatus =
      invoiceStatus === "recycling" ? "recycling" : "waiting_for_gateway";
    await bloquearAcessoSemCancelarAssinatura(
      accountId,
      subscriptionId,
      mpStatus,
      paymentId,
    );
    console.log(
      `[webhook MP] Fatura ${invoiceStatus} — account ${accountId} permanece ATIVO (retentativa MP)`,
    );
    return;
  }

  // Sem payment id ainda — só registra status da fatura.
  if (!paymentId) {
    await prisma.subscription.update({
      where: { id: subscriptionId },
      data: { mpStatus: invoiceStatus || "waiting_for_gateway" },
    });
    console.log(
      `[webhook MP] Authorized payment sem payment.id (${invoiceStatus}) — account ${accountId}`,
    );
    return;
  }

  // SEMPRE consultar o Payment — nunca confiar no nested invoice.payment.
  const paymentData = (await payment.get({
    id: paymentId,
  })) as PaymentMp;

  if (ehValidacaoCartaoMp(paymentData)) {
    console.log("[webhook MP] Card validation ignorado", { paymentId });
    return;
  }

  if (pagamentoAcreditado(paymentData)) {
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

    // Pacote proporcional: não reseta ciclo nem chama ativação canônica.
    if (
      await tentarAplicarPacotePorPagamento({
        accountId,
        subscriptionId,
        paymentId,
      })
    ) {
      console.log(
        `[webhook MP] Pacote acreditado (authorized_payment) — account ${accountId}`,
      );
      return;
    }

    const subUpgrade = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: {
        upgradeParaPlanoId: true,
        proximoPlanoId: true,
        status: true,
      },
    });

    // Diferença de upgrade: não reseta ciclo nem chama ativação canônica.
    if (subUpgrade?.upgradeParaPlanoId) {
      await atualizarTentativaAposWebhook({
        mpPaymentId: paymentId,
        status: PaymentAttemptStatus.ACREDITADO,
        mpStatus: "accredited",
        mpStatusDetail: paymentData.status_detail ?? "accredited",
      });
      const { aplicou } = await aplicarUpgradeAcreditado({
        accountId,
        subscriptionId,
        paymentId,
      });
      console.log(
        `[webhook MP] Upgrade acreditado (authorized_payment) — account ${accountId}`,
        { aplicou },
      );
      return;
    }

    const subscriptionData: {
      mpPaymentId: string;
      mpStatus: string;
      mpCardLastFour?: string | null;
      mpCardBrand?: string | null;
      proximaCobranca?: Date;
      renovaEm?: Date;
    } = {
      mpPaymentId: paymentId,
      mpStatus: "accredited",
      mpCardLastFour: ehPixOuBoleto ? null : cartao.lastFour,
      mpCardBrand: ehPixOuBoleto ? null : cartao.brand,
    };

    if (nextPaymentDate) {
      subscriptionData.proximaCobranca = new Date(nextPaymentDate);
      subscriptionData.renovaEm = new Date(nextPaymentDate);
    } else {
      const renovaEm = new Date();
      renovaEm.setMonth(renovaEm.getMonth() + 1);
      subscriptionData.proximaCobranca = renovaEm;
      subscriptionData.renovaEm = renovaEm;
    }

    const { ativou, jaEstavaAtiva } =
      await ativarSubscriptionAposPagamentoAcreditado(
        accountId,
        subscriptionId,
        subscriptionData,
      );

    await garantirTentativaCartaoAcreditada({
      subscriptionId,
      paymentId,
      valor: Number(
        paymentData.transaction_amount ?? invoiceData.transaction_amount ?? 0,
      ),
      statusDetail: paymentData.status_detail
        ? String(paymentData.status_detail)
        : "accredited",
      mpPreapprovalId: preapprovalId || null,
    });

    if (!ativou) return;

    // Renovação com downgrade agendado → efetiva o plano menor.
    if (subUpgrade?.proximoPlanoId && jaEstavaAtiva) {
      await efetivarDowngradeNaRenovacao({ accountId, subscriptionId });
    }

    // Renovação com troca de método agendada → efetiva CARTÃO↔PIX.
    if (jaEstavaAtiva) {
      await efetivarTrocaMetodoAgendada(subscriptionId);
      await efetivarCancelamentosPacotesNaRenovacao(accountId);
    }

    const valorPago = Number(
      paymentData.transaction_amount ?? invoiceData.transaction_amount ?? 0,
    );
    await posAtivacaoAcreditada({
      accountId,
      subscriptionId,
      valorPago,
      jaEstavaAtiva,
    });

    console.log(
      `[webhook MP] Cobrança acreditada (authorized_payment) — account ${accountId}`,
    );
    return;
  }

  const statusDetail =
    paymentData.status_detail ?? paymentData.status ?? "rejected";

  if (
    paymentData.status === "rejected" ||
    paymentData.status === "cancelled" ||
    paymentData.status === "canceled"
  ) {
    const subAtual = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: {
        status: true,
        mpPreapprovalId: true,
        mpPaymentId: true,
        mpStatus: true,
        proximaCobranca: true,
        renovaEm: true,
        upgradeParaPlanoId: true,
      },
    });

    const mpStatusRecusa = String(statusDetail);

    if (
      await tentarReverterPacotePorPagamento({
        accountId,
        subscriptionId,
        paymentId,
        mpStatus: mpStatusRecusa,
      })
    ) {
      console.log(
        `[webhook MP] Pacote recusado (authorized_payment) — account ${accountId}`,
        statusDetail,
      );
      return;
    }

    // Upgrade diferença recusada: não muda plano, sem recycling.
    if (subAtual?.upgradeParaPlanoId) {
      await reverterUpgradeRecusado({
        accountId,
        subscriptionId,
        paymentId,
        mpStatus: mpStatusRecusa,
      });
      console.log(
        `[webhook MP] Upgrade recusado (authorized_payment) — account ${accountId}`,
        statusDetail,
      );
      return;
    }

    // 1ª cobrança (PENDENTE, nunca accredited): encerra tentativa — mesmo após
    // recycling transitório. Renovação ATIVA: bloqueia sem cancelar (MP retenta).
    if (
      subAtual &&
      ehPrimeiraCobrancaAssinatura(subAtual) &&
      (paymentData.status === "cancelled" ||
        paymentData.status === "canceled" ||
        paymentData.status === "rejected")
    ) {
      await encerrarPrimeiraCobrancaRecusada({
        accountId,
        subscriptionId,
        mpStatus: mpStatusRecusa,
        mpPaymentId: paymentId,
        mpPreapprovalId: preapprovalId || subAtual.mpPreapprovalId,
      });
      await notificarPagamentoRecusado(accountId, subscriptionId, mpStatusRecusa);
      console.log(
        `[webhook MP] Authorized payment recusado (1ª cobrança) — tentativa encerrada — account ${accountId}`,
        statusDetail,
      );
      return;
    }

    if (
      subAtual &&
      ehRenovacaoAssinaturaAtiva(subAtual) &&
      (paymentData.status === "cancelled" ||
        paymentData.status === "canceled" ||
        paymentData.status === "rejected")
    ) {
      // MP ainda retenta renovação — grava recycling (não demove Account).
      await bloquearAcessoSemCancelarAssinatura(
        accountId,
        subscriptionId,
        "recycling",
        paymentId,
      );
      console.log(
        `[webhook MP] Authorized payment recusado (renovação em recycling) — account ${accountId} permanece ATIVO`,
        statusDetail,
      );
      return;
    }

    // Fallback: recusa sem renovação ATIVA clara — demove se não for retry.
    await bloquearAcessoSemCancelarAssinatura(
      accountId,
      subscriptionId,
      mpStatusRecusa,
      paymentId,
    );
    console.log(
      `[webhook MP] Authorized payment recusado (sem cancelar) — account ${accountId}`,
      statusDetail,
    );
    return;
  }

  // in_process / pending / pending_review_manual
  await prisma.subscription.update({
    where: { id: subscriptionId },
    data: {
      mpPaymentId: paymentId,
      mpStatus: String(statusDetail),
    },
  });
  console.log(
    `[webhook MP] Authorized payment em análise (${statusDetail}) — account ${accountId}`,
  );
}

async function handlePayment(paymentId: string) {
  const paymentData = (
    billingE2eStubAtivo()
      ? (() => {
          const stub = e2eStubGetPayment(String(paymentId));
          if (!stub) {
            throw new Error(`[e2e-stub] payment ausente: ${paymentId}`);
          }
          return stub;
        })()
      : await payment.get({ id: paymentId })
  ) as PaymentMp;

  if (ehValidacaoCartaoMp(paymentData)) {
    console.log("[webhook MP] Card validation ignorado", { paymentId });
    return;
  }

  // Link de checkout gerado por agente (/checkout/link/{token}).
  if (parseExternalRefLink(paymentData.external_reference)) {
    const aplicada = await aplicarStatusLinkPorPayment({
      paymentId: String(paymentId),
      status: paymentData.status,
      externalReference: paymentData.external_reference,
      valor: typeof paymentData.transaction_amount === "number" ? paymentData.transaction_amount : null,
      parcelas: typeof paymentData.installments === "number" ? paymentData.installments : null,
    });
    if (aplicada) {
      logInfo("mp.webhook.link_checkout_atualizado", { paymentId, status: paymentData.status });
      return;
    }
  }

  const compraFerramentaId = parseExternalRefFerramenta(
    paymentData.external_reference,
  );
  const contratoServicoId = parseExternalRefServico(
    paymentData.external_reference,
  );
  if (contratoServicoId) {
    const aplicada = await aplicarStatusContratoPorPayment({
      paymentId: String(paymentId),
      status: paymentData.status,
      statusDetail: paymentData.status_detail,
      externalReference: paymentData.external_reference,
    });
    if (aplicada) {
      logInfo("mp.webhook.contrato_servico_atualizado", {
        paymentId,
        contratoServicoId,
        status: paymentData.status,
      });
      return;
    }
  }
  if (compraFerramentaId) {
    const aplicada = await aplicarStatusCompraFerramentaPorPayment({
      paymentId: String(paymentId),
      status: paymentData.status,
      statusDetail: paymentData.status_detail,
      externalReference: paymentData.external_reference,
    });
    if (aplicada) {
      logInfo("mp.webhook.ferramenta_atualizada", {
        paymentId,
        compraFerramentaId,
        status: paymentData.status,
      });
      return;
    }
  }

  const preapprovalId = extrairPreapprovalIdDoPayment(paymentData);

  // 0) PaymentAttempt por mpPaymentId (caminho preferido pós-Fase 2).
  // 1) Canônico: preapproval_id do payment → mpPreapprovalId no banco.
  // 2) Fallback: external_reference.
  // 3) Último recurso: payment mais recente por candidata (caro / timing).
  const refsFromAttempt = await resolverRefsPorPaymentAttempt(String(paymentId));
  const refsFromPreapproval =
    await resolverRefsPorPreapprovalId(preapprovalId);
  const refsFromExternal =
    compraFerramentaId || contratoServicoId
      ? null
      : parseExternalRef(paymentData.external_reference);
  const refs =
    refsFromAttempt ??
    refsFromPreapproval ??
    refsFromExternal ??
    (await resolverRefsPorPaymentIdMp(String(paymentId)));

  if (!refs) {
    const ferramentaPorPayment = await aplicarStatusCompraFerramentaPorPayment({
      paymentId: String(paymentId),
      status: paymentData.status,
      statusDetail: paymentData.status_detail,
      externalReference: paymentData.external_reference,
    });
    if (ferramentaPorPayment) {
      logInfo("mp.webhook.ferramenta_por_payment_id", { paymentId });
      return;
    }
    const contratoPorPayment = await aplicarStatusContratoPorPayment({
      paymentId: String(paymentId),
      status: paymentData.status,
      statusDetail: paymentData.status_detail,
      externalReference: paymentData.external_reference,
    });
    if (contratoPorPayment) {
      logInfo("mp.webhook.contrato_servico_por_payment_id", { paymentId });
      return;
    }
    console.log("[webhook MP] Payment sem subscription resolvida — ignorado", {
      paymentId,
      preapprovalId,
      status: paymentData.status,
      status_detail: paymentData.status_detail,
      operation_type: paymentData.operation_type,
    });
    return;
  }

  if (refsFromPreapproval) {
    console.log(
      "[webhook MP] Payment resolvido via mpPreapprovalId",
      {
        paymentId,
        preapprovalId,
        accountId: refs.accountId,
        subscriptionId: refs.subscriptionId,
      },
    );
  } else if (!refsFromExternal) {
    console.log(
      "[webhook MP] Payment sem preapproval/external_ref — resolvido via payment mais recente",
      {
        paymentId,
        accountId: refs.accountId,
        subscriptionId: refs.subscriptionId,
      },
    );
  }

  const { accountId, subscriptionId } = refs;
  console.log("[webhook MP] Payment consultado", {
    paymentId,
    accountId,
    status: paymentData.status,
    status_detail: paymentData.status_detail,
  });

  const paymentStatus = (paymentData.status ?? "").toLowerCase();

  // A10 — estorno / chargeback: revoga prova de pagamento e acesso.
  if (
    paymentStatus === "refunded" ||
    paymentStatus === "charged_back" ||
    paymentStatus === "chargedback"
  ) {
    const mpStatusEstorno = paymentStatus === "refunded" ? "refunded" : "charged_back";
    await atualizarTentativaAposWebhook({
      mpPaymentId: String(paymentId),
      status: PaymentAttemptStatus.CANCELADO,
      mpStatus: mpStatusEstorno,
      mpStatusDetail: paymentData.status_detail
        ? String(paymentData.status_detail)
        : mpStatusEstorno,
    });

    const subEstorno = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: {
        status: true,
        mpPreapprovalId: true,
        mpPaymentId: true,
      },
    });

    if (subEstorno?.mpPreapprovalId) {
      try {
        await cancelarPreapprovalMp(subEstorno.mpPreapprovalId);
      } catch (err) {
        logErro("mp.webhook.estorno_cancel_preapproval_falhou", {
          accountId,
          subscriptionId,
          preapprovalId: subEstorno.mpPreapprovalId,
          erro: err instanceof Error ? err.message : String(err),
        });
      }
    }

    await prisma.$transaction([
      prisma.subscription.update({
        where: { id: subscriptionId },
        data: {
          status: SubscriptionStatus.CANCELADA,
          canceladaEm: new Date(),
          mpStatus: mpStatusEstorno,
          mpPaymentId: String(paymentId),
          ...dadosLimparAcessoProvisorio(),
        },
      }),
      prisma.account.update({
        where: { id: accountId },
        data: { status: AccountStatus.CANCELADO },
      }),
    ]);

    console.log(
      `[webhook MP] Payment ${mpStatusEstorno} — acesso revogado — account ${accountId}`,
      {
        paymentId,
        subscriptionId,
        status_detail: paymentData.status_detail,
      },
    );
    return;
  }

  const subscription = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: {
      mpPreapprovalId: true,
      mpPaymentId: true,
      mpStatus: true,
      status: true,
      proximaCobranca: true,
      renovaEm: true,
      upgradeParaPlanoId: true,
      proximoPlanoId: true,
    },
  });

  // Renovações com preapproval: o caminho canônico é authorized_payment.
  // Ainda assim, se este payment for o da 1ª cobrança ou veio sem invoice, processamos.
  const jaAcreditado =
    subscription?.mpPaymentId === String(paymentId) &&
    subscription.mpStatus === "accredited" &&
    subscription.status === SubscriptionStatus.ATIVA &&
    !subscription.upgradeParaPlanoId;

  if (jaAcreditado) {
    console.log(
      `[webhook MP] Payment já acreditado (idempotente) — account ${accountId}`,
    );
    await atualizarTentativaAposWebhook({
      mpPaymentId: String(paymentId),
      status: PaymentAttemptStatus.ACREDITADO,
      mpStatus: "accredited",
      mpStatusDetail: paymentData.status_detail ?? "accredited",
    });
    return;
  }

  if (pagamentoAcreditado(paymentData)) {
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

    // Pacote proporcional (cartão ou Pix): não reseta ciclo.
    if (
      await tentarAplicarPacotePorPagamento({
        accountId,
        subscriptionId,
        paymentId: String(paymentId),
      })
    ) {
      console.log(
        `[webhook MP] Pacote acreditado (payment) — account ${accountId}`,
      );
      return;
    }

    await atualizarTentativaAposWebhook({
      mpPaymentId: String(paymentId),
      status: PaymentAttemptStatus.ACREDITADO,
      mpStatus: "accredited",
      mpStatusDetail: paymentData.status_detail ?? "accredited",
    });

    // Diferença de upgrade (cartão ou Pix).
    if (subscription?.upgradeParaPlanoId) {
      const { aplicou } = await aplicarUpgradeAcreditado({
        accountId,
        subscriptionId,
        paymentId: String(paymentId),
      });
      console.log(
        `[webhook MP] Upgrade acreditado (payment) — account ${accountId}`,
        { aplicou },
      );
      return;
    }

    const renovaEm = new Date();
    renovaEm.setMonth(renovaEm.getMonth() + 1);

    const { ativou, jaEstavaAtiva } =
      await ativarSubscriptionAposPagamentoAcreditado(
        accountId,
        subscriptionId,
        {
          mpPaymentId: String(paymentId),
          mpStatus: "accredited",
          mpCardLastFour: ehPixOuBoleto ? null : cartao.lastFour,
          mpCardBrand: ehPixOuBoleto ? null : cartao.brand,
          renovaEm,
          proximaCobranca: renovaEm,
        },
      );

    if (!ativou) return;

    if (subscription?.proximoPlanoId && jaEstavaAtiva) {
      await efetivarDowngradeNaRenovacao({ accountId, subscriptionId });
    }

    if (jaEstavaAtiva) {
      await efetivarTrocaMetodoAgendada(subscriptionId);
      await efetivarCancelamentosPacotesNaRenovacao(accountId);
    }

    await posAtivacaoAcreditada({
      accountId,
      subscriptionId,
      valorPago: Number(paymentData.transaction_amount ?? 0),
      jaEstavaAtiva,
    });

    console.log(
      `[webhook MP] Pagamento acreditado — account ${accountId}`,
    );
    return;
  }

  const statusDetail =
    paymentData.status_detail ?? paymentData.status ?? "pending";

  if (
    paymentData.status === "in_process" ||
    paymentData.status === "pending" ||
    paymentData.status === "authorized" ||
    statusDetail === "pending_review_manual"
  ) {
    await prisma.subscription.update({
      where: { id: subscriptionId },
      data: {
        mpPaymentId: String(paymentId),
        mpStatus: String(statusDetail),
      },
    });
    console.log(
      `[webhook MP] Pagamento em análise (${statusDetail}) — account ${accountId}`,
    );
    return;
  }

  if (
    paymentData.status === "rejected" ||
    paymentData.status === "cancelled" ||
    paymentData.status === "canceled"
  ) {
    const mpStatusRecusa = String(statusDetail);

    await atualizarTentativaAposWebhook({
      mpPaymentId: String(paymentId),
      status:
        paymentData.status === "rejected"
          ? PaymentAttemptStatus.RECUSADO
          : PaymentAttemptStatus.CANCELADO,
      mpStatus: paymentData.status,
      mpStatusDetail: mpStatusRecusa,
    });

    if (
      await tentarReverterPacotePorPagamento({
        accountId,
        subscriptionId,
        paymentId: String(paymentId),
        mpStatus: mpStatusRecusa,
      })
    ) {
      console.log(
        `[webhook MP] Pacote recusado (payment) — account ${accountId}`,
        statusDetail,
      );
      return;
    }

    if (subscription?.upgradeParaPlanoId) {
      await reverterUpgradeRecusado({
        accountId,
        subscriptionId,
        paymentId: String(paymentId),
        mpStatus: mpStatusRecusa,
      });
      console.log(
        `[webhook MP] Upgrade recusado (payment) — account ${accountId}`,
        statusDetail,
      );
      return;
    }

    if (subscription && ehPrimeiraCobrancaAssinatura(subscription)) {
      await encerrarPrimeiraCobrancaRecusada({
        accountId,
        subscriptionId,
        mpStatus: mpStatusRecusa,
        mpPaymentId: String(paymentId),
        mpPreapprovalId: subscription.mpPreapprovalId,
      });
      await notificarPagamentoRecusado(accountId, subscriptionId, mpStatusRecusa);
      console.log(
        `[webhook MP] Payment recusado (1ª cobrança) — tentativa encerrada — account ${accountId}`,
        statusDetail,
        mensagemRecusaMp(mpStatusRecusa),
      );
      return;
    }

    if (subscription && ehRenovacaoAssinaturaAtiva(subscription)) {
      // MP ainda retenta renovação — grava recycling (não demove Account).
      await bloquearAcessoSemCancelarAssinatura(
        accountId,
        subscriptionId,
        "recycling",
        String(paymentId),
      );
      console.log(
        `[webhook MP] Payment recusado (renovação em recycling) — account ${accountId} permanece ATIVO`,
        statusDetail,
        mensagemRecusaMp(mpStatusRecusa),
      );
      return;
    }

    if (subscription?.mpPreapprovalId) {
      await bloquearAcessoSemCancelarAssinatura(
        accountId,
        subscriptionId,
        cobraEmRetry(subscription.mpStatus)
          ? "recycling"
          : mpStatusRecusa,
        String(paymentId),
      );
    } else {
      await prisma.subscription.update({
        where: { id: subscriptionId },
        data: {
          mpPaymentId: String(paymentId),
          mpStatus: mpStatusRecusa,
          ...dadosLimparAcessoProvisorio(),
        },
      });
    }
    console.log(
      `[webhook MP] Pagamento recusado (sem cancelar assinatura) — account ${accountId}`,
      statusDetail,
      mensagemRecusaMp(mpStatusRecusa),
    );
  }
}

/**
 * Processa notificação MP (consulta recurso + aplica efeitos financeiros).
 * Deve ser chamado somente após persistir/reivindicar o evento durável.
 */
export async function processarNotificacaoWebhookMp(
  type: string,
  resourceId: string,
): Promise<void> {
  logInfo("mp.webhook.processando", { tipo: type, resourceId });

  if (type === "subscription_preapproval") {
    await handleSubscriptionPreapproval(resourceId);
    return;
  }
  if (type === "subscription_authorized_payment") {
    await handleSubscriptionAuthorizedPayment(resourceId);
    return;
  }
  if (type === "payment") {
    await handlePayment(resourceId);
  }
}
