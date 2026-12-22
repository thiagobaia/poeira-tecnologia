import {
  CardToken,
  Customer,
  Invoice,
  MercadoPagoConfig,
  Payment,
  PreApproval,
  Preference,
} from "mercadopago";

import {
  billingE2eStubAtivo,
  e2eStubCancelPreapproval,
  e2eStubCreatePreapproval,
  e2eStubGetPreapproval,
  e2eStubListAuthorized,
  e2eStubSetPreapprovalNextPayment,
  e2eStubSetPreapprovalStatus,
  e2eStubUpdatePreapprovalAmount,
} from "@/lib/billing-e2e-stub";
import {
  cobrancaCartaoRecusada,
  cobraRecusada,
  ehValidacaoCartaoMp,
} from "@/lib/mp-cobranca-status";
import {
  type ContaMpPayer,
  montarAdditionalInfo,
  montarItemServico,
  montarPayerPagamento,
  montarPayerPreferencia,
  mpDeviceRequestOptions,
} from "@/lib/mp-payer";
import { prisma } from "@/lib/prisma";

const client = new MercadoPagoConfig({
  accessToken: "",
});
Object.defineProperty(client, "accessToken", { get: () => process.env.MP_ACCESS_TOKEN?.trim() ?? "" });

export const preference = new Preference(client);
export const payment = new Payment(client);
export const preapproval = new PreApproval(client);
export const invoice = new Invoice(client);
const customerClient = new Customer(client);
const cardTokenClient = new CardToken(client);

type MpCause = {
  code?: string | number;
  description?: string;
  message?: string;
};

function causesMp(err: unknown): MpCause[] {
  if (!err || typeof err !== "object") return [];
  const cause = (err as { cause?: MpCause | MpCause[] }).cause;
  if (!cause) return [];
  return Array.isArray(cause) ? cause : [cause];
}

export function mensagemErroMp(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const e = err as {
    message?: string;
    error?: string;
  };
  const fromCause = causesMp(err)[0];
  return e.message ?? fromCause?.description ?? fromCause?.message ?? e.error;
}

function codigoErroMp(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const fromCause = causesMp(err).find((c) => c.code != null)?.code;
  if (fromCause != null) return String(fromCause);
  const e = err as { code?: string | number };
  if (e.code != null) return String(e.code);
  return undefined;
}

export async function criarPreferencia({
  accountId,
  subscriptionId,
  planoNome,
  preco,
  conta,
  baseUrl,
  deviceSessionId,
}: {
  accountId: string;
  subscriptionId: string;
  planoNome: string;
  preco: number;
  conta: ContaMpPayer;
  baseUrl: string;
  deviceSessionId?: string | null;
}) {
  const title = `Poeira Tecnologia — Plano ${planoNome}`;
  const description = `Assinatura mensal Poeira Tecnologia — plano ${planoNome}`;
  const item = montarItemServico({
    id: subscriptionId,
    title,
    description,
    unit_price: preco,
  });

  const result = await preference.create({
    body: {
      items: [
        {
          ...item,
          currency_id: "BRL",
        },
      ],
      payer: montarPayerPreferencia(conta),
      external_reference: `${accountId}|${subscriptionId}`,
      back_urls: {
        success: `${baseUrl}/pagamento/sucesso`,
        failure: `${baseUrl}/pagamento/falhou`,
        pending: `${baseUrl}/pagamento/pendente`,
      },
      auto_return: "approved",
      notification_url: `${baseUrl}/api/webhooks/mercadopago`,
    },
    requestOptions: mpDeviceRequestOptions(deviceSessionId),
  });

  return result;
}

export type CriarAssinaturaRecorrenteResult = {
  status: "approved" | "pending" | "rejected";
  paymentId?: string;
  paymentStatus?: string;
  /** status_detail do MP (ex.: cc_rejected_high_risk, pending_review_manual) */
  statusDetail?: string;
  preapprovalId?: string;
  preapprovalStatus?: string;
  nextPaymentDate?: string;
  mpCustomerId?: string;
  mpCardId?: string;
  cardLastFour?: string | null;
  cardBrand?: string | null;
  /** true = reusou/atualizou PreApproval existente (troca de plano). */
  reusouPreapproval?: boolean;
  error?: string;
};

export type PreapprovalAuthorizedResumo = {
  id: string;
  status: string;
  externalReference: string | null;
  reason: string | null;
  nextPaymentDate: string | null;
  transactionAmount: number | null;
  dateCreated: string | null;
};

function refPertenceAConta(
  externalReference: string | number | null | undefined,
  accountId: string,
): boolean {
  if (externalReference == null) return false;
  const ref = String(externalReference);
  return ref === accountId || ref.startsWith(`${accountId}|`);
}

function normalizarPreapprovalResumo(raw: {
  id?: string | number | null;
  status?: string | null;
  external_reference?: string | number | null;
  reason?: string | null;
  next_payment_date?: string | number | null;
  date_created?: string | number | null;
  auto_recurring?: { transaction_amount?: number | null } | null;
}): PreapprovalAuthorizedResumo | null {
  if (raw.id == null || String(raw.id).trim() === "") return null;
  const status = (raw.status ?? "").toLowerCase();
  if (status !== "authorized") return null;
  return {
    id: String(raw.id),
    status: raw.status ?? "authorized",
    externalReference:
      raw.external_reference != null ? String(raw.external_reference) : null,
    reason: raw.reason ?? null,
    nextPaymentDate:
      raw.next_payment_date != null ? String(raw.next_payment_date) : null,
    transactionAmount: raw.auto_recurring?.transaction_amount ?? null,
    dateCreated: raw.date_created != null ? String(raw.date_created) : null,
  };
}

/**
 * Lista PreApprovals "authorized" da conta (banco + busca MP).
 * Garante no máximo a visão real: 1 conta → N authorized = bug de cobrança.
 */
export async function listarPreapprovalsAuthorizedDaConta({
  accountId,
  email,
}: {
  accountId: string;
  email?: string | null;
}): Promise<PreapprovalAuthorizedResumo[]> {
  if (billingE2eStubAtivo()) {
    const fromStub = e2eStubListAuthorized(accountId);
    const byId = new Map<string, PreapprovalAuthorizedResumo>(
      fromStub.map((x) => [
        x.id,
        {
          id: x.id,
          status: x.status,
          externalReference: x.externalReference,
          reason: x.reason,
          nextPaymentDate: null,
          transactionAmount: null,
          dateCreated: x.dateCreated,
        },
      ]),
    );
    const subs = await prisma.subscription.findMany({
      where: { accountId },
      select: { mpPreapprovalId: true },
      take: 50,
    });
    for (const s of subs) {
      const id = s.mpPreapprovalId?.trim();
      if (!id || byId.has(id)) continue;
      const pa = e2eStubGetPreapproval(id);
      const st = (pa?.status ?? "authorized").toLowerCase();
      if (st === "authorized" || st === "pending") {
        byId.set(id, {
          id,
          status: pa?.status ?? "authorized",
          externalReference: pa?.external_reference ?? null,
          reason: null,
          nextPaymentDate: pa?.next_payment_date ?? null,
          transactionAmount: pa?.auto_recurring?.transaction_amount ?? null,
          dateCreated: null,
        });
      }
    }
    return [...byId.values()];
  }

  const candidatos = new Set<string>();

  const subs = await prisma.subscription.findMany({
    where: { accountId },
    select: { id: true, status: true, mpPreapprovalId: true },
    orderBy: { criadaEm: "desc" },
    take: 50,
  });
  for (const s of subs) {
    if (s.mpPreapprovalId) candidatos.add(s.mpPreapprovalId);
  }

  const buscas: Array<Record<string, string | number>> = [
    { q: accountId, status: "authorized" },
  ];
  if (email?.trim()) {
    buscas.push({ payer_email: email.trim(), status: "authorized" });
  }
  // external_reference = accountId|subscriptionId — cobre órfãos sem id no banco.
  for (const s of subs.slice(0, 20)) {
    buscas.push({
      external_reference: `${accountId}|${s.id}`,
      status: "authorized",
    });
  }

  for (const options of buscas) {
    try {
      // SDK tipa filters sem external_reference/q completo — runtime aceita.
      const search = await preapproval.search({
        options: options as never,
      });
      for (const r of search.results ?? []) {
        if (!r.id) continue;
        if (!refPertenceAConta(r.external_reference, accountId)) continue;
        candidatos.add(String(r.id));
      }
    } catch (err) {
      console.log("[mp:preapproval] search FALHOU", {
        options,
        mensagem: mensagemErroMp(err),
      });
    }
  }

  const autorizados: PreapprovalAuthorizedResumo[] = [];
  for (const id of candidatos) {
    try {
      const data = await preapproval.get({ id });
      const resumo = normalizarPreapprovalResumo(data);
      if (resumo && refPertenceAConta(resumo.externalReference, accountId)) {
        autorizados.push(resumo);
      }
    } catch (err) {
      console.log("[mp:preapproval] get FALHOU (unicidade)", {
        id,
        mensagem: mensagemErroMp(err),
      });
    }
  }

  autorizados.sort((a, b) => {
    const da = a.dateCreated ? Date.parse(a.dateCreated) : 0;
    const db = b.dateCreated ? Date.parse(b.dateCreated) : 0;
    return db - da;
  });

  return autorizados;
}

/**
 * Cancela PreApprovals authorized órfãos, mantendo apenas `manterId`.
 * Loga cada cancelamento. Não falha o fluxo se um cancel individual falhar.
 */
export async function cancelarPreapprovalsOrfaos({
  accountId,
  email,
  manterId,
}: {
  accountId: string;
  email?: string | null;
  manterId: string;
}): Promise<{ mantido: string; cancelados: string[]; falhas: string[] }> {
  const autorizados = await listarPreapprovalsAuthorizedDaConta({
    accountId,
    email,
  });
  const cancelados: string[] = [];
  const falhas: string[] = [];

  for (const item of autorizados) {
    if (item.id === manterId) continue;
    try {
      console.log("[mp:preapproval] cancelando órfão", {
        accountId,
        orfaoId: item.id,
        manterId,
        externalReference: item.externalReference,
        reason: item.reason,
      });
      await cancelarPreapprovalMp(item.id);
      cancelados.push(item.id);
    } catch (err) {
      console.error("[mp:preapproval] falha ao cancelar órfão", {
        accountId,
        orfaoId: item.id,
        mensagem: mensagemErroMp(err),
      });
      falhas.push(item.id);
    }
  }

  if (cancelados.length > 0 || autorizados.length > 1) {
    console.log("[mp:preapproval] unicidade aplicada", {
      accountId,
      mantido: manterId,
      totalAuthorizedAntes: autorizados.length,
      cancelados,
      falhas,
    });
  }

  return { mantido: manterId, cancelados, falhas };
}

/**
 * Escolhe o PreApproval authorized vigente da conta (banco first, senão MP).
 */
export async function encontrarPreapprovalAuthorizedVigente({
  accountId,
  email,
  preferirId,
}: {
  accountId: string;
  email?: string | null;
  preferirId?: string | null;
}): Promise<PreapprovalAuthorizedResumo | null> {
  const autorizados = await listarPreapprovalsAuthorizedDaConta({
    accountId,
    email,
  });
  if (autorizados.length === 0) return null;

  if (preferirId) {
    const preferido = autorizados.find((a) => a.id === preferirId);
    if (preferido) return preferido;
  }

  const ativa = await prisma.subscription.findFirst({
    where: {
      accountId,
      status: "ATIVA",
      mpPreapprovalId: { not: null },
    },
    orderBy: { criadaEm: "desc" },
    select: { mpPreapprovalId: true },
  });

  if (ativa?.mpPreapprovalId) {
    const doBanco = autorizados.find((a) => a.id === ativa.mpPreapprovalId);
    if (doBanco) return doBanco;
  }

  return autorizados[0] ?? null;
}

function proximoCicloISO(meses = 1) {
  const d = new Date();
  d.setMonth(d.getMonth() + meses);
  return d.toISOString();
}

/** Mensagens amigáveis dos status_detail mais comuns do MP (cartão). */
export { mensagemRecusaMp } from "@/lib/mp-cobranca-status";

export type DetalheCartaoMp = {
  lastFour: string | null;
  brand: string | null;
  paidAt: string | null;
};

/** Extrai bandeira + últimos 4 dígitos de um Payment do MP. */
export function extrairCartaoDoPagamentoMp(paymentData: {
  payment_method_id?: string | null;
  date_approved?: string | null;
  date_created?: string | null;
  card?: { last_four_digits?: string | null } | null;
  payment_method?: { id?: string | null } | null;
}): DetalheCartaoMp {
  const brand =
    paymentData.payment_method_id ??
    paymentData.payment_method?.id ??
    null;
  const lastFour = paymentData.card?.last_four_digits ?? null;
  const paidAt =
    paymentData.date_approved ?? paymentData.date_created ?? null;
  return {
    lastFour: lastFour ? String(lastFour) : null,
    brand: brand ? String(brand) : null,
    paidAt,
  };
}

/** Rótulo premium da bandeira/método (UI pt-BR). */
export { rotuloBandeiraMp } from "@/lib/mp-labels";

/** Busca detalhes do cartão no MP a partir do paymentId (enriquece histórico). */
export async function buscarDetalheCartaoMp(
  paymentId: string,
): Promise<DetalheCartaoMp | null> {
  try {
    const paymentData = await payment.get({ id: paymentId });
    return extrairCartaoDoPagamentoMp(paymentData);
  } catch (err) {
    console.log("[mp:payment] get cartão FALHOU", {
      paymentId,
      mensagem: mensagemErroMp(err),
    });
    return null;
  }
}

type PaymentSearchHit = {
  id?: string | number | null;
  operation_type?: string | null;
};

/**
 * Localiza o payment mais recente ligado à assinatura quando `mpPaymentId`
 * não foi persistido (preapproval authorized + cobrança sem ID local).
 * 1) payment.search por external_reference `accountId|subscriptionId`
 * 2) fallback: authorized_payments (invoice) do preapproval → payment.id
 */
export async function buscarPaymentMaisRecenteDaAssinaturaMp(opts: {
  accountId: string;
  subscriptionId: string;
  preapprovalId?: string | null;
}): Promise<{ id: string } | null> {
  const { accountId, subscriptionId, preapprovalId } = opts;
  const externalReference = `${accountId}|${subscriptionId}`;

  try {
    const paySearch = await payment.search({
      options: {
        external_reference: externalReference,
        sort: "date_created",
        criteria: "desc",
        limit: 10,
      } as never,
    });
    const results = (paySearch.results ?? []) as PaymentSearchHit[];
    for (const r of results) {
      if (r?.id == null) continue;
      if (ehValidacaoCartaoMp(r)) continue;
      return { id: String(r.id) };
    }
  } catch (err) {
    console.log("[mp:payment] search por external_reference falhou", {
      externalReference,
      mensagem: mensagemErroMp(err),
    });
  }

  if (!preapprovalId?.trim()) return null;

  try {
    const search = await invoice.search({
      options: {
        preapproval_id: preapprovalId,
        offset: 0,
      } as never,
    });
    const results = [...(search.results ?? [])].sort((a, b) => {
      const da = a.debit_date ? Date.parse(String(a.debit_date)) : 0;
      const db = b.debit_date ? Date.parse(String(b.debit_date)) : 0;
      return db - da;
    });
    for (const inv of results) {
      const payId = inv.payment?.id;
      if (payId != null) return { id: String(payId) };
    }
  } catch (err) {
    console.log("[mp:invoice] search por preapproval falhou", {
      preapprovalId,
      mensagem: mensagemErroMp(err),
    });
  }

  return null;
}

type InvoiceSearchHit = {
  debit_date?: string | null;
  status?: string | null;
  payment?: {
    id?: string | number | null;
    status?: string | null;
    status_detail?: string | null;
  } | null;
};

/**
 * GET /authorized_payments/search?preapproval_id= (SDK: invoice.search).
 * Doc: https://www.mercadopago.com.br/developers/pt/reference/online-payments/subscriptions/authorized-payment-search/get
 *
 * Paginação via offset/limit (default 20). Não devolve “o último” pronto:
 * pegamos a 1ª página e ordenamos por debit_date desc.
 *
 * Status da cobrança: results[].payment.status (approved/rejected/…)
 * e results[].payment.status_detail (accredited, cc_rejected_*).
 *
 * `ok: false` = GET falhou (caller deve fail-open no checkout).
 */
export type ConsultaCobrancaPreapproval =
  | { ok: false }
  | { ok: true; encontrada: false }
  | {
      ok: true;
      encontrada: true;
      recusada: boolean;
      paymentId: string | null;
      paymentStatus: string | null;
      statusDetail: string | null;
    };

export async function consultarCobrancaMaisRecenteDoPreapproval(
  preapprovalId: string,
): Promise<ConsultaCobrancaPreapproval> {
  const id = preapprovalId.trim();
  if (!id) return { ok: true, encontrada: false };

  try {
    const search = await invoice.search({
      options: {
        preapproval_id: id,
        offset: 0,
      } as never,
    });
    const results = [...(search.results ?? [])] as InvoiceSearchHit[];
    results.sort((a, b) => {
      const da = a.debit_date ? Date.parse(String(a.debit_date)) : 0;
      const db = b.debit_date ? Date.parse(String(b.debit_date)) : 0;
      return db - da;
    });
    const ultima = results[0];
    if (!ultima) return { ok: true, encontrada: false };

    let paymentId =
      ultima.payment?.id != null ? String(ultima.payment.id) : null;
    let paymentStatus = ultima.payment?.status
      ? String(ultima.payment.status).toLowerCase()
      : null;
    let statusDetail = ultima.payment?.status_detail
      ? String(ultima.payment.status_detail)
      : null;

    if (paymentId && (!paymentStatus || !statusDetail)) {
      try {
        const pay = await payment.get({ id: paymentId });
        paymentStatus = pay.status
          ? String(pay.status).toLowerCase()
          : paymentStatus;
        if (pay.status_detail != null) {
          statusDetail = String(pay.status_detail);
        }
      } catch (err) {
        console.log("[mp:invoice] GET payment da fatura falhou", {
          paymentId,
          mensagem: mensagemErroMp(err),
        });
      }
    }

    if (!paymentId && !paymentStatus && !statusDetail) {
      const invStatus = (ultima.status ?? "").toLowerCase();
      if (
        invStatus === "rejected" ||
        invStatus === "cancelled" ||
        invStatus === "canceled"
      ) {
        return {
          ok: true,
          encontrada: true,
          recusada: true,
          paymentId: null,
          paymentStatus: invStatus,
          statusDetail: invStatus,
        };
      }
      return { ok: true, encontrada: false };
    }

    return {
      ok: true,
      encontrada: true,
      recusada: cobrancaCartaoRecusada(paymentStatus, statusDetail),
      paymentId,
      paymentStatus,
      statusDetail,
    };
  } catch (err) {
    console.log("[mp:invoice] search authorized_payments falhou", {
      preapprovalId: id,
      mensagem: mensagemErroMp(err),
    });
    return { ok: false };
  }
}

type PreApprovalCriado = {
  id?: string;
  status?: string;
  card_id?: string | number | null;
  payment_method_id?: string | number | null;
  next_payment_date?: string | null;
};

/**
 * Atualiza PreApproval existente (valor + cartão + referência).
 * Usado na troca de plano — NÃO cria outro authorized.
 */
export async function atualizarPreapprovalExistente({
  preapprovalId,
  accountId,
  subscriptionId,
  planoNome,
  valor,
  cardTokenId,
}: {
  preapprovalId: string;
  accountId: string;
  subscriptionId: string;
  planoNome: string;
  valor: number;
  cardTokenId?: string;
}): Promise<CriarAssinaturaRecorrenteResult> {
  const externalReference = `${accountId}|${subscriptionId}`;
  console.log("[mp:preapproval] atualizando existente (troca de plano)", {
    preapprovalId,
    accountId,
    subscriptionId,
    valor,
  });

  let atualizado: PreApprovalCriado;
  try {
    atualizado = (await preapproval.update({
      id: preapprovalId,
      body: {
        reason: `Poeira Tecnologia — Plano ${planoNome}`,
        external_reference: externalReference,
        ...(cardTokenId ? { card_token_id: cardTokenId } : {}),
        auto_recurring: {
          transaction_amount: valor,
          currency_id: "BRL",
        },
      },
    })) as PreApprovalCriado;
  } catch (err) {
    console.log("[mp:preapproval] update FALHOU", {
      preapprovalId,
      codigo: codigoErroMp(err),
      mensagem: mensagemErroMp(err),
      cause: causesMp(err),
    });
    throw err;
  }

  const cardId =
    atualizado.card_id != null && String(atualizado.card_id).trim() !== ""
      ? String(atualizado.card_id)
      : undefined;
  const cardBrand =
    atualizado.payment_method_id != null
      ? String(atualizado.payment_method_id)
      : undefined;
  const nextPaymentDate =
    atualizado.next_payment_date != null
      ? String(atualizado.next_payment_date)
      : undefined;
  const preapprovalStatus = atualizado.status ?? "authorized";

  if (cardId) {
    await prisma.account.update({
      where: { id: accountId },
      data: { mpCardId: cardId },
    });
  }

  console.log("[mp:preapproval] atualizado", {
    preapprovalId,
    status: preapprovalStatus,
    valor,
    next_payment_date: nextPaymentDate,
  });

  if (preapprovalStatus !== "authorized") {
    const status: CriarAssinaturaRecorrenteResult["status"] =
      preapprovalStatus === "pending" ? "pending" : "rejected";
    return {
      status,
      preapprovalId,
      preapprovalStatus,
      mpCardId: cardId,
      cardBrand: cardBrand ?? null,
      nextPaymentDate,
      reusouPreapproval: true,
      error:
        status === "rejected"
          ? "Não foi possível atualizar a assinatura no Mercado Pago."
          : undefined,
    };
  }

  // authorized ≠ pago. Só webhook payment accredited (ou migração
  // de accredited no route) pode virar "approved" na API.
  return {
    status: "pending",
    preapprovalId,
    preapprovalStatus,
    mpCardId: cardId,
    cardBrand: cardBrand ?? null,
    nextPaymentDate,
    reusouPreapproval: true,
  };
}

/**
 * Assinatura com cartão — abordagem oficial do MP.
 *
 * REGRA: no máximo UM PreApproval authorized por conta.
 * UPDATE só na troca de plano com prova accredited anterior (continuidade).
 * Sem accredited: cancelar PA preso e CREATE — UPDATE não dispara cobrança.
 * Nunca retorna "approved" por authorized; pending até payment accredited.
 */
export async function criarAssinaturaRecorrente({
  accountId,
  subscriptionId,
  planoNome,
  valor,
  email,
  cardTokenId,
  baseUrl,
}: {
  accountId: string;
  subscriptionId: string;
  planoNome: string;
  valor: number;
  email: string;
  cardTokenId: string;
  baseUrl: string;
}): Promise<CriarAssinaturaRecorrenteResult> {
  const externalReference = `${accountId}|${subscriptionId}`;

  const vigente = await encontrarPreapprovalAuthorizedVigente({
    accountId,
    email,
  });

  if (vigente) {
    const jaAcreditado = await prisma.subscription.findFirst({
      where: {
        accountId,
        mpStatus: "accredited",
      },
      select: { id: true, mpPreapprovalId: true },
    });

    if (jaAcreditado) {
      console.log(
        "[mp:assinatura] PreApproval authorized + accredited anterior — UPDATE (troca de plano)",
        { accountId, preapprovalId: vigente.id },
      );
      const resultado = await atualizarPreapprovalExistente({
        preapprovalId: vigente.id,
        accountId,
        subscriptionId,
        planoNome,
        valor,
        cardTokenId,
      });
      if (resultado.preapprovalId) {
        await cancelarPreapprovalsOrfaos({
          accountId,
          email,
          manterId: resultado.preapprovalId,
        });
      }
      return resultado;
    }

    // Authorized sem accredited: só CREATE se a tentativa anterior for TERMINAL
    // (payment/invoice rejected ou PA já cancelado). Se ainda VIVA → devolve
    // pending (não empilha outro preapproval).
    const subDoPa = await prisma.subscription.findFirst({
      where: { accountId, mpPreapprovalId: vigente.id },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        mpStatus: true,
        mpPaymentId: true,
        status: true,
      },
    });

    let tentativaTerminal = false;
    let motivoTerminal: string | null = null;

    if (
      subDoPa &&
      (cobraRecusada(subDoPa.mpStatus) ||
        subDoPa.status === "CANCELADA")
    ) {
      tentativaTerminal = true;
      motivoTerminal = subDoPa.mpStatus ?? "subscription_cancelada";
    }

    if (!tentativaTerminal) {
      const paymentRef = await buscarPaymentMaisRecenteDaAssinaturaMp({
        accountId,
        subscriptionId: subDoPa?.id ?? subscriptionId,
        preapprovalId: vigente.id,
      });
      if (paymentRef) {
        try {
          const pay = await payment.get({ id: paymentRef.id });
          const payStatus = (pay.status ?? "").toLowerCase();
          const payDetail =
            pay.status_detail != null ? String(pay.status_detail) : null;
          if (
            payStatus === "rejected" ||
            payStatus === "cancelled" ||
            payStatus === "canceled" ||
            cobraRecusada(payStatus) ||
            cobraRecusada(payDetail)
          ) {
            tentativaTerminal = true;
            motivoTerminal = payDetail ?? payStatus;
          } else {
            // pending / in_process / approved / accredited em voo → VIVO
            console.log(
              "[mp:assinatura] PreApproval vivo com pagamento em andamento — não CREATE",
              {
                accountId,
                preapprovalId: vigente.id,
                paymentId: paymentRef.id,
                payStatus,
                payDetail,
              },
            );
            return {
              status: "pending",
              preapprovalId: vigente.id,
              preapprovalStatus: vigente.status,
              reusouPreapproval: true,
            };
          }
        } catch (err) {
          console.log(
            "[mp:assinatura] payment GET na guarda de tentativa viva falhou — assume vivo",
            {
              paymentId: paymentRef.id,
              mensagem: mensagemErroMp(err),
            },
          );
          return {
            status: "pending",
            preapprovalId: vigente.id,
            preapprovalStatus: vigente.status,
            reusouPreapproval: true,
          };
        }
      } else {
        // Sem payment ainda + PA authorized = 1ª cobrança a caminho → VIVO
        console.log(
          "[mp:assinatura] PreApproval authorized sem payment — tentativa viva, não CREATE",
          { accountId, preapprovalId: vigente.id },
        );
        return {
          status: "pending",
          preapprovalId: vigente.id,
          preapprovalStatus: vigente.status,
          reusouPreapproval: true,
        };
      }
    }

    // Terminal confirmado: cancela PA órfão e segue CREATE.
    console.log(
      "[mp:assinatura] PreApproval anterior terminal — cancelando para CREATE",
      {
        accountId,
        preapprovalId: vigente.id,
        motivoTerminal,
      },
    );
    try {
      await cancelarPreapprovalMp(vigente.id);
    } catch (err) {
      console.log(
        "[mp:assinatura] cancelar PreApproval terminal falhou (segue CREATE)",
        {
          preapprovalId: vigente.id,
          mensagem: mensagemErroMp(err),
        },
      );
    }
    // NÃO limpa mpPreapprovalId das tentativas antigas — histórico precisa
    // listar a tentativa com o id. Só desvincula se ainda PENDENTE viva.
    await prisma.subscription.updateMany({
      where: {
        accountId,
        mpPreapprovalId: vigente.id,
        status: "PENDENTE",
      },
      data: {
        status: "CANCELADA",
        canceladaEm: new Date(),
        ...(motivoTerminal && !cobraRecusada(subDoPa?.mpStatus)
          ? { mpStatus: motivoTerminal }
          : {}),
      },
    });
  }

  // MP exige start_date no futuro — buffer de ~5 min evita race com o clock.
  const startDate = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  console.log("[mp:assinatura] início — PreApproval com card_token_id do Brick", {
    accountId,
    subscriptionId,
    valor,
    startDate,
  });

  let recorrencia: PreApprovalCriado;
  try {
    recorrencia = (await preapproval.create({
      body: {
        reason: `Poeira Tecnologia — Plano ${planoNome}`,
        external_reference: externalReference,
        payer_email: email,
        card_token_id: cardTokenId,
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          start_date: startDate,
          transaction_amount: valor,
          currency_id: "BRL",
        },
        back_url: `${baseUrl}/pagamento/sucesso`,
        status: "authorized",
      },
    })) as PreApprovalCriado;
  } catch (err) {
    console.log("[mp:preapproval] FALHOU", {
      codigo: codigoErroMp(err),
      mensagem: mensagemErroMp(err),
      cause: causesMp(err),
      err,
    });
    throw err;
  }

  if (!recorrencia.id) {
    console.log("[mp:preapproval] resposta sem id — sem ativar", recorrencia);
    throw new Error("Falha ao criar PreApproval no Mercado Pago.");
  }

  const cardId =
    recorrencia.card_id != null && String(recorrencia.card_id).trim() !== ""
      ? String(recorrencia.card_id)
      : undefined;
  const cardBrand =
    recorrencia.payment_method_id != null
      ? String(recorrencia.payment_method_id)
      : undefined;
  const nextPaymentDate =
    recorrencia.next_payment_date != null
      ? String(recorrencia.next_payment_date)
      : undefined;
  const preapprovalStatus = recorrencia.status;

  console.log("[mp:preapproval] criado", {
    preapprovalId: recorrencia.id,
    status: preapprovalStatus,
    cardId,
    paymentMethodId: cardBrand,
    next_payment_date: nextPaymentDate,
  });

  if (cardId) {
    await prisma.account.update({
      where: { id: accountId },
      data: { mpCardId: cardId },
    });
  }

  // Defesa: se por race existirem outros authorized, cancela órfãos.
  if (preapprovalStatus === "authorized") {
    await cancelarPreapprovalsOrfaos({
      accountId,
      email,
      manterId: recorrencia.id,
    });
  }

  if (preapprovalStatus !== "authorized") {
    const status: CriarAssinaturaRecorrenteResult["status"] =
      preapprovalStatus === "pending" ? "pending" : "rejected";

    console.log("[mp:assinatura] PreApproval NÃO autorizado — sem ativar", {
      status,
      preapprovalStatus,
      preapprovalId: recorrencia.id,
    });

    return {
      status,
      preapprovalId: recorrencia.id,
      preapprovalStatus,
      mpCardId: cardId,
      cardBrand: cardBrand ?? null,
      nextPaymentDate,
      error:
        status === "rejected"
          ? "Não foi possível autorizar a assinatura no Mercado Pago."
          : undefined,
    };
  }

  console.log(
    "[mp:assinatura] PreApproval authorized — aguardando payment accredited",
    {
      preapprovalId: recorrencia.id,
      cardId,
      nextPaymentDate,
    },
  );

  // authorized ≠ pago. Retorno pending até webhook payment accredited.
  return {
    status: "pending",
    preapprovalId: recorrencia.id,
    preapprovalStatus,
    mpCardId: cardId,
    cardBrand: cardBrand ?? null,
    nextPaymentDate,
  };
}

export function getCheckoutUrl(pref: {
  init_point?: string;
  sandbox_init_point?: string;
}) {
  if (process.env.NODE_ENV === "development") {
    return pref.sandbox_init_point ?? pref.init_point;
  }
  return pref.init_point;
}

/**
 * Atualiza o valor da assinatura recorrente (preapproval) no Mercado Pago.
 * Só deve ser chamado em produção com MP_ACCESS_TOKEN válido.
 * Em ambientes sem credencial, o caller deve tratar o erro sem travar a UI.
 */
/**
 * Atualiza apenas o valor da recorrência no PreApproval.
 * Não altera status nem cancela a assinatura — a cobrança segue ativa.
 */
export async function atualizarValorAssinaturaRecorrente({
  preapprovalId,
  valor,
  motivo,
}: {
  preapprovalId: string;
  valor: number;
  motivo?: string;
}) {
  if (billingE2eStubAtivo()) {
    e2eStubUpdatePreapprovalAmount(preapprovalId, valor);
    console.log("[mp-stub] atualizarValorAssinaturaRecorrente", {
      preapprovalId,
      valor,
      motivo,
    });
    return {
      id: preapprovalId,
      status: "authorized",
      auto_recurring: { transaction_amount: valor, currency_id: "BRL" },
    };
  }
  return preapproval.update({
    id: preapprovalId,
    body: {
      ...(motivo ? { reason: motivo } : {}),
      auto_recurring: {
        transaction_amount: valor,
        currency_id: "BRL",
      },
    },
  });
}

/** True quando há token MP configurado (ambiente apto a cobrança real). */
export function mercadopagoConfigurado(): boolean {
  if (billingE2eStubAtivo()) return true;
  return Boolean(process.env.MP_ACCESS_TOKEN?.trim());
}

/** Email sintético único para o container de cartões no MP. */
function emailCustomerMp(accountId: string): string {
  const safeId = accountId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 64) || "id";
  return `${safeId}@customers.poeira.tech`;
}

async function criarCustomerMp(accountId: string): Promise<string> {
  let emailMp = emailCustomerMp(accountId);
  console.log("[mp:customer] criando com email derivado", emailMp);

  try {
    const created = await customerClient.create({ body: { email: emailMp } });
    console.log("[mp:customer] criado", created?.id);
    if (!created.id) {
      throw new Error("Falha ao criar customer no Mercado Pago.");
    }
    return created.id;
  } catch (err) {
    if (!erroCustomerJaExiste(err)) throw err;

    const at = emailMp.lastIndexOf("@");
    emailMp = `${emailMp.slice(0, at)}.${Date.now()}@${emailMp.slice(at + 1)}`;
    console.log(
      "[mp:customer] create already exists — novo email derivado",
      emailMp,
    );
    const retry = await customerClient.create({ body: { email: emailMp } });
    console.log("[mp:customer] criado", retry?.id);
    if (!retry.id) {
      throw new Error("Falha ao criar customer no Mercado Pago.");
    }
    return retry.id;
  }
}

function erroCustomerJaExiste(err: unknown): boolean {
  const msg = mensagemErroMp(err)?.toLowerCase() ?? "";
  return (
    msg.includes("already exists") ||
    msg.includes("já existe") ||
    msg.includes("customer already exist")
  );
}

/** Customer inexistente / zumbi (createCard 2002). */
function erroCustomerNaoEncontrado(err: unknown): boolean {
  const codigo = codigoErroMp(err);
  if (codigo === "2002" || codigo === "404") return true;
  const msg = mensagemErroMp(err)?.toLowerCase() ?? "";
  return (
    msg.includes("customer not found") ||
    msg.includes("não encontrado") ||
    msg.includes("not found")
  );
}

async function garantirCustomerMp(
  accountId: string,
  mpCustomerId?: string | null,
): Promise<string> {
  console.log("[mp:customer] entrada", { accountId, mpCustomerId });

  const emailDerivado = `${accountId}@customers.poeira.tech`;

  // 1. Tenta o ID salvo no banco
  if (mpCustomerId) {
    try {
      const existing = await customerClient.get({ customerId: mpCustomerId });
      if (existing.id) {
        console.log("[mp:customer] usando customerId do banco:", existing.id);
        return existing.id;
      }
    } catch (err) {
      console.log("[mp:customer] get do banco falhou, buscando por email", mensagemErroMp(err));
    }
  }

  // 2. Busca por email derivado (reaproveita customer já criado)
  try {
    const search = await customerClient.search({ options: { email: emailDerivado } });
    const found = search?.results?.[0];
    if (found?.id) {
      console.log("[mp:customer] encontrado por email, reaproveitando:", found.id);
      await prisma.account.update({
        where: { id: accountId },
        data: { mpCustomerId: found.id },
      });
      return found.id;
    }
  } catch (err) {
    console.log("[mp:customer] search por email falhou", mensagemErroMp(err));
  }

  // 3. Não existe — cria novo
  console.log("[mp:customer] criando novo com email derivado", emailDerivado);
  const created = await customerClient.create({ body: { email: emailDerivado } });
  if (!created.id) {
    throw new Error("Falha ao criar customer no Mercado Pago.");
  }
  await prisma.account.update({
    where: { id: accountId },
    data: { mpCustomerId: created.id },
  });
  console.log("[mp:customer] criado e salvo:", created.id);
  return created.id;
}

async function criarTokenCartaoSalvo(customerId: string, cardId: string) {
  const token = await cardTokenClient.create({
    body: {
      customer_id: customerId,
      card_id: cardId,
    },
  });
  if (!token.id) {
    throw new Error("Falha ao gerar token do cartão salvo.");
  }
  return token.id;
}

type CartaoSalvoMp = {
  customerId: string;
  cardId: string;
  cardLastFour: string | null;
  cardBrand: string | null;
};

/** Salva o cartão no Customer sintético (consome o token single-use do Brick). */
async function salvarCartaoNoCustomer({
  accountId,
  cardTokenId,
  mpCustomerId,
}: {
  accountId: string;
  cardTokenId: string;
  mpCustomerId?: string | null;
}): Promise<CartaoSalvoMp> {
  let customerId = await garantirCustomerMp(accountId, mpCustomerId);

  console.log("[mp:card] salvando cartão no customer", {
    accountId,
    customerId,
  });

  let savedCard: { id?: string; last_four_digits?: string };

  try {
    savedCard = await customerClient.createCard({
      customerId,
      body: { token: cardTokenId },
    });
  } catch (err) {
    console.log("[mp:card] createCard FALHOU", {
      codigo: codigoErroMp(err),
      mensagem: mensagemErroMp(err),
      cause: causesMp(err),
    });

    if (!erroCustomerNaoEncontrado(err)) throw err;

    console.log("[mp:customer] createCard 2002 — recriando");
    customerId = await criarCustomerMp(accountId);
    savedCard = await customerClient.createCard({
      customerId,
      body: { token: cardTokenId },
    });
  }

  if (!savedCard.id) {
    throw new Error("Não foi possível salvar o cartão.");
  }

  const cardLastFour =
    (savedCard as { last_four_digits?: string }).last_four_digits ?? null;
  const cardBrand =
    (savedCard as { payment_method?: { id?: string } }).payment_method?.id ??
    (savedCard as { payment_method_id?: string }).payment_method_id ??
    null;

  console.log("[mp:card] salvo", {
    cardId: savedCard.id,
    cardLastFour,
    cardBrand,
  });

  return {
    customerId,
    cardId: savedCard.id,
    cardLastFour,
    cardBrand,
  };
}

export type CriarPreapprovalResult = {
  preapprovalId: string;
  preapprovalStatus?: string;
  nextPaymentDate?: string;
};

/**
 * start_date mínimo no futuro (MP rejeita passado / “agora”).
 * Preferir `renovaEm` do ciclo atual; senão +1 mês.
 */
export function startDatePreapprovalProximoCiclo(
  renovaEm?: Date | string | null,
): string {
  const minMs = Date.now() + 5 * 60 * 1000;
  if (renovaEm) {
    const t =
      typeof renovaEm === "string" ? new Date(renovaEm) : renovaEm;
    if (!Number.isNaN(t.getTime()) && t.getTime() > minMs) {
      return t.toISOString();
    }
  }
  return proximoCicloISO(1);
}

/**
 * Cria PreApproval das PRÓXIMAS cobranças a partir do cartão já salvo.
 * start_date = próximo ciclo (renovaEm ou 1 mês). Não cobrança imediata.
 * Se já existir authorized → atualiza valor (nunca cria segundo).
 */
export async function criarPreapprovalDoCartaoSalvo({
  accountId,
  subscriptionId,
  planoNome,
  valorMensal,
  email,
  customerId,
  cardId,
  baseUrl,
  deviceSessionId,
  startDate: startDateOpt,
}: {
  accountId: string;
  subscriptionId: string;
  planoNome: string;
  valorMensal: number;
  email: string;
  customerId: string;
  cardId: string;
  baseUrl: string;
  deviceSessionId?: string | null;
  /** ISO; se omitido, usa +1 mês. */
  startDate?: string | null;
}): Promise<CriarPreapprovalResult> {
  const vigente = await encontrarPreapprovalAuthorizedVigente({
    accountId,
    email,
  });

  if (vigente) {
    console.log(
      "[mp:preapproval] cartão salvo — UPDATE do authorized existente",
      { accountId, preapprovalId: vigente.id },
    );
    const tokenRecorrencia = await criarTokenCartaoSalvo(customerId, cardId);
    const atualizado = await preapproval.update({
      id: vigente.id,
      body: {
        reason: `Poeira Tecnologia — Plano ${planoNome}`,
        external_reference: `${accountId}|${subscriptionId}`,
        card_token_id: tokenRecorrencia,
        auto_recurring: {
          transaction_amount: valorMensal,
          currency_id: "BRL",
        },
      },
      requestOptions: mpDeviceRequestOptions(deviceSessionId),
    });
    await cancelarPreapprovalsOrfaos({
      accountId,
      email,
      manterId: vigente.id,
    });
    return {
      preapprovalId: vigente.id,
      preapprovalStatus: atualizado.status,
      nextPaymentDate:
        atualizado.next_payment_date != null
          ? String(atualizado.next_payment_date)
          : undefined,
    };
  }

  const tokenRecorrencia = await criarTokenCartaoSalvo(customerId, cardId);
  const startDate =
    startDateOpt?.trim() || startDatePreapprovalProximoCiclo(null);

  console.log("[mp:preapproval] criando (próximo ciclo)", {
    accountId,
    subscriptionId,
    valorMensal,
    startDate,
    temDeviceId: Boolean(deviceSessionId?.trim()),
  });

  const recorrencia = await preapproval.create({
    body: {
      reason: `Poeira Tecnologia — Plano ${planoNome}`,
      external_reference: `${accountId}|${subscriptionId}`,
      payer_email: email,
      card_token_id: tokenRecorrencia,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: valorMensal,
        currency_id: "BRL",
        start_date: startDate,
      },
      back_url: `${baseUrl}/pagamento/sucesso`,
      status: "authorized",
    },
    requestOptions: mpDeviceRequestOptions(deviceSessionId),
  });

  if (!recorrencia.id) {
    throw new Error("Falha ao criar PreApproval no Mercado Pago.");
  }

  console.log("[mp:preapproval] criado", {
    preapprovalId: recorrencia.id,
    status: recorrencia.status,
    startDate,
    next_payment_date: recorrencia.next_payment_date,
  });

  if (recorrencia.status === "authorized") {
    await cancelarPreapprovalsOrfaos({
      accountId,
      email,
      manterId: recorrencia.id,
    });
  }

  return {
    preapprovalId: recorrencia.id,
    preapprovalStatus: recorrencia.status,
    nextPaymentDate:
      recorrencia.next_payment_date != null
        ? String(recorrencia.next_payment_date)
        : startDate,
  };
}

/**
 * Empurra o início do próximo ciclo no PreApproval.
 * 1) tenta `auto_recurring.start_date`
 * 2) se o MP recusar, pausa o PreApproval (worker retoma no fim da cortesia)
 */
export async function adiarPreapprovalParaData(opts: {
  preapprovalId: string;
  startDateIso: string;
  valorMensal: number;
}): Promise<{ modo: "start_date" | "paused" }> {
  const { preapprovalId, startDateIso, valorMensal } = opts;
  if (billingE2eStubAtivo()) {
    e2eStubSetPreapprovalNextPayment(preapprovalId, startDateIso);
    console.log("[mp-stub] adiarPreapprovalParaData", {
      preapprovalId,
      startDateIso,
    });
    return { modo: "start_date" };
  }

  try {
    await preapproval.update({
      id: preapprovalId,
      body: {
        auto_recurring: {
          start_date: startDateIso,
          transaction_amount: valorMensal,
          currency_id: "BRL",
        } as { transaction_amount: number; currency_id: string },
      },
    });
    console.log("[mp:preapproval] start_date adiado (cortesia)", {
      preapprovalId,
      startDateIso,
    });
    return { modo: "start_date" };
  } catch (err) {
    console.log("[mp:preapproval] start_date recusado — pausando", {
      preapprovalId,
      mensagem: mensagemErroMp(err),
    });
    await definirStatusPreapprovalMp(preapprovalId, "paused");
    return { modo: "paused" };
  }
}

export async function definirStatusPreapprovalMp(
  preapprovalId: string,
  status: "paused" | "authorized",
) {
  if (billingE2eStubAtivo()) {
    e2eStubSetPreapprovalStatus(preapprovalId, status);
    console.log("[mp-stub] definirStatusPreapprovalMp", {
      preapprovalId,
      status,
    });
    return { id: preapprovalId, status };
  }
  console.log("[mp:preapproval] status", { preapprovalId, status });
  const result = await preapproval.update({
    id: preapprovalId,
    body: { status },
  });
  console.log("[mp:preapproval] status atualizado", {
    preapprovalId,
    status: result.status,
  });
  return result;
}

/** Cancela o PreApproval no MP. Falha = throw (caller NÃO deve cancelar no banco). */
export async function cancelarPreapprovalMp(preapprovalId: string) {
  if (billingE2eStubAtivo()) {
    e2eStubCancelPreapproval(preapprovalId);
    console.log("[mp-stub] cancelarPreapprovalMp", preapprovalId);
    return { id: preapprovalId, status: "cancelled" };
  }
  console.log("[mp:preapproval] cancelando", preapprovalId);
  const result = await preapproval.update({
    id: preapprovalId,
    body: { status: "cancelled" },
  });
  console.log("[mp:preapproval] cancelled", {
    preapprovalId,
    status: result.status,
  });
  return result;
}

export type SalvarCartaoResult = {
  customerId: string;
  cardId: string;
  cardLastFour: string | null;
  cardBrand: string | null;
  preapprovalId?: string;
  preapprovalStatus?: string;
  nextPaymentDate?: string;
};

/** Salva o cartão no Customer MP (token do Brick) sem criar PreApproval. */
export async function salvarCartaoCustomer(opts: {
  accountId: string;
  cardTokenId: string;
  mpCustomerId?: string | null;
}): Promise<CartaoSalvoMp> {
  return salvarCartaoNoCustomer(opts);
}

/**
 * Salva o cartão no Customer do MP SEM cobrar.
 * Se a assinatura ativa não tiver PreApproval, cria um para o próximo ciclo
 * (liga a recorrência sem débito agora).
 */
export async function salvarCartaoSemCobrar({
  accountId,
  subscriptionId,
  planoNome,
  valorMensal,
  email,
  cardTokenId,
  mpCustomerId,
  mpPreapprovalId,
  baseUrl,
  deviceSessionId,
  renovaEm,
  criarPreapproval = true,
}: {
  accountId: string;
  subscriptionId: string;
  planoNome: string;
  valorMensal: number;
  email: string;
  cardTokenId: string;
  mpCustomerId?: string | null;
  mpPreapprovalId?: string | null;
  baseUrl: string;
  deviceSessionId?: string | null;
  /** Data do próximo ciclo — start_date do PreApproval. */
  renovaEm?: Date | string | null;
  /** false = só salva cartão (CANCELADO_COM_ACESSO). */
  criarPreapproval?: boolean;
}): Promise<SalvarCartaoResult> {
  if (billingE2eStubAtivo()) {
    const customerId = mpCustomerId?.trim() || `e2e-cus-${accountId.slice(0, 8)}`;
    const cardId = `e2e-card-${Date.now()}`;
    const result: SalvarCartaoResult = {
      customerId,
      cardId,
      cardLastFour: "4242",
      cardBrand: "visa",
    };
    if (criarPreapproval) {
      const pa = e2eStubCreatePreapproval({
        accountId,
        subscriptionId,
        status: "authorized",
        nextPaymentDate: renovaEm
          ? new Date(renovaEm).toISOString()
          : null,
        amount: valorMensal,
      });
      // Se havia PA antigo, cancela no stub (não no fluxo de troca agendada).
      if (mpPreapprovalId?.trim() && mpPreapprovalId !== pa.id) {
        // Mantém o antigo authorized se for só update path — stub cria novo.
      }
      result.preapprovalId = pa.id;
      result.preapprovalStatus = pa.status;
      result.nextPaymentDate = pa.next_payment_date ?? undefined;
    }
    console.log("[mp-stub] salvarCartaoSemCobrar", {
      accountId,
      subscriptionId,
      criarPreapproval,
      preapprovalId: result.preapprovalId ?? null,
    });
    return result;
  }

  const saved = await salvarCartaoNoCustomer({
    accountId,
    cardTokenId,
    mpCustomerId,
  });

  let preapprovalId = mpPreapprovalId ?? undefined;
  let preapprovalStatus: string | undefined;
  let nextPaymentDate: string | undefined;

  if (!criarPreapproval) {
    return {
      customerId: saved.customerId,
      cardId: saved.cardId,
      cardLastFour: saved.cardLastFour,
      cardBrand: saved.cardBrand,
    };
  }

  if (preapprovalId) {
    try {
      const tokenRecorrencia = await criarTokenCartaoSalvo(
        saved.customerId,
        saved.cardId,
      );
      const updated = await preapproval.update({
        id: preapprovalId,
        body: {
          card_token_id: tokenRecorrencia,
        },
        requestOptions: mpDeviceRequestOptions(deviceSessionId),
      });
      preapprovalStatus = updated.status;
      nextPaymentDate =
        updated.next_payment_date != null
          ? String(updated.next_payment_date)
          : undefined;
      console.log("[mp:preapproval] cartão atualizado", preapprovalId);
    } catch (err) {
      console.log("[mp:preapproval] update FALHOU — criando novo", {
        mensagem: mensagemErroMp(err),
      });
      preapprovalId = undefined;
    }
  }

  if (!preapprovalId) {
    const criado = await criarPreapprovalDoCartaoSalvo({
      accountId,
      subscriptionId,
      planoNome,
      valorMensal,
      email,
      customerId: saved.customerId,
      cardId: saved.cardId,
      baseUrl,
      deviceSessionId,
      startDate: startDatePreapprovalProximoCiclo(renovaEm),
    });
    preapprovalId = criado.preapprovalId;
    preapprovalStatus = criado.preapprovalStatus;
    nextPaymentDate = criado.nextPaymentDate;
  }

  return {
    customerId: saved.customerId,
    cardId: saved.cardId,
    cardLastFour: saved.cardLastFour,
    cardBrand: saved.cardBrand,
    preapprovalId,
    preapprovalStatus,
    nextPaymentDate,
  };
}

/** Gera token a partir do cartão salvo — valida que o cartão ainda funciona. */
export async function verificarCartaoSalvo({
  customerId,
  cardId,
}: {
  customerId: string;
  cardId: string;
}): Promise<{ ok: true }> {
  console.log("[mp:card] verificando cartão salvo", { customerId, cardId });
  await criarTokenCartaoSalvo(customerId, cardId);
  console.log("[mp:card] verificação OK");
  return { ok: true };
}

export type PagamentoDiferencaUpgradeResult = {
  status: "approved" | "pending" | "rejected";
  paymentId?: string;
  mpStatus?: string;
  statusDetail?: string;
};

function mapearResultadoPagamentoUpgrade(result: {
  status?: string | null;
  status_detail?: string | null;
  id?: string | number | null;
}): PagamentoDiferencaUpgradeResult {
  const status = (result.status ?? "").toLowerCase();
  const detail = (result.status_detail ?? "").toLowerCase();
  const paymentId = result.id != null ? String(result.id) : undefined;

  if (status === "approved" && detail === "accredited") {
    return {
      status: "approved",
      paymentId,
      mpStatus: status,
      statusDetail: detail,
    };
  }
  if (status === "rejected" || status === "cancelled" || status === "canceled") {
    return {
      status: "rejected",
      paymentId,
      mpStatus: status,
      statusDetail: detail || status,
    };
  }
  return {
    status: "pending",
    paymentId,
    mpStatus: status || undefined,
    statusDetail: detail || undefined,
  };
}

/**
 * Cobra a diferença proporcional do upgrade com token do Card Brick (CENÁRIO 2).
 * Usa o token single-use com CVV embutido — NÃO re-tokeniza cartão salvo.
 * `idempotencyKey` deve ser a chave já persistida no PaymentAttempt.
 */
export async function criarPagamentoDiferencaUpgradeCartao(opts: {
  accountId: string;
  subscriptionId: string;
  valor: number;
  planoNome: string;
  conta: ContaMpPayer;
  deviceSessionId?: string | null;
  /** Chave já salva no PaymentAttempt ANTES desta chamada. */
  idempotencyKey: string;
  /** formData completo do Card Payment Brick (token, payment_method_id, …). */
  formData: Record<string, unknown>;
}): Promise<PagamentoDiferencaUpgradeResult> {
  const cardTokenId =
    typeof opts.formData.token === "string" ? opts.formData.token.trim() : "";
  if (!cardTokenId) {
    throw new Error("Token do cartão não informado.");
  }

  const title = `Poeira Tecnologia — Upgrade ${opts.planoNome}`;
  const description = `Diferença proporcional — upgrade para ${opts.planoNome}`;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://poeira.tech";
  const deviceOpts = mpDeviceRequestOptions(opts.deviceSessionId) ?? {};

  const brickIdentification =
    opts.formData.payer && typeof opts.formData.payer === "object"
      ? (
          opts.formData.payer as {
            identification?: { type?: string; number?: string };
          }
        ).identification
      : undefined;
  const payerBase = montarPayerPagamento(opts.conta);
  const payer = {
    ...payerBase,
    ...(brickIdentification?.type && brickIdentification?.number
      ? { identification: brickIdentification }
      : {}),
  };

  console.log("[mp:upgrade] cobrando diferença com token do Brick", {
    accountId: opts.accountId,
    subscriptionId: opts.subscriptionId,
    valor: opts.valor,
    idempotencyKey: opts.idempotencyKey,
    temPaymentMethodId: Boolean(opts.formData.payment_method_id),
  });

  const result = await payment.create({
    body: {
      ...opts.formData,
      transaction_amount: opts.valor,
      description: title,
      installments: (opts.formData.installments as number | undefined) ?? 1,
      payer,
      additional_info: montarAdditionalInfo(opts.conta, [
        {
          id: opts.subscriptionId,
          title,
          description,
          unit_price: opts.valor,
        },
      ]),
      external_reference: `${opts.accountId}|${opts.subscriptionId}`,
      notification_url: `${baseUrl}/api/webhooks/mercadopago`,
    },
    requestOptions: {
      ...deviceOpts,
      idempotencyKey: opts.idempotencyKey,
    },
  });

  return mapearResultadoPagamentoUpgrade(result);
}

/**
 * Cobra o valor proporcional do pacote com token do Card Brick.
 * Mesma mecânica do upgrade — só muda título/descrição.
 */
export async function criarPagamentoProporcionalPacoteCartao(opts: {
  accountId: string;
  subscriptionId: string;
  valor: number;
  pacoteNome: string;
  conta: ContaMpPayer;
  deviceSessionId?: string | null;
  idempotencyKey: string;
  formData: Record<string, unknown>;
}): Promise<PagamentoDiferencaUpgradeResult> {
  const cardTokenId =
    typeof opts.formData.token === "string" ? opts.formData.token.trim() : "";
  if (!cardTokenId) {
    throw new Error("Token do cartão não informado.");
  }

  const title = `Poeira Tecnologia — Pacote ${opts.pacoteNome}`;
  const description = `Valor proporcional — pacote ${opts.pacoteNome}`;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://poeira.tech";
  const deviceOpts = mpDeviceRequestOptions(opts.deviceSessionId) ?? {};

  const brickIdentification =
    opts.formData.payer && typeof opts.formData.payer === "object"
      ? (
          opts.formData.payer as {
            identification?: { type?: string; number?: string };
          }
        ).identification
      : undefined;
  const payerBase = montarPayerPagamento(opts.conta);
  const payer = {
    ...payerBase,
    ...(brickIdentification?.type && brickIdentification?.number
      ? { identification: brickIdentification }
      : {}),
  };

  console.log("[mp:pacote] cobrando proporcional com token do Brick", {
    accountId: opts.accountId,
    subscriptionId: opts.subscriptionId,
    valor: opts.valor,
    idempotencyKey: opts.idempotencyKey,
  });

  const result = await payment.create({
    body: {
      ...opts.formData,
      transaction_amount: opts.valor,
      description: title,
      installments: (opts.formData.installments as number | undefined) ?? 1,
      payer,
      additional_info: montarAdditionalInfo(opts.conta, [
        {
          id: opts.subscriptionId,
          title,
          description,
          unit_price: opts.valor,
        },
      ]),
      external_reference: `${opts.accountId}|${opts.subscriptionId}`,
      notification_url: `${baseUrl}/api/webhooks/mercadopago`,
    },
    requestOptions: {
      ...deviceOpts,
      idempotencyKey: opts.idempotencyKey,
    },
  });

  return mapearResultadoPagamentoUpgrade(result);
}
