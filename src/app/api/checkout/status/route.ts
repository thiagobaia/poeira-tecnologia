import { PaymentAttemptStatus } from "@/generated/prisma/client"
import { auth } from "@/lib/auth"
import {
  subscriptionTemPagamentoAcreditado,
  type SubscriptionAcesso,
} from "@/lib/assinatura-acesso"
import {
  normalizarStatusCheckout,
  type StatusCheckoutDuravel,
} from "@/lib/checkout-status"
import {
  estadoContaCanonico,
  type EstadoContaCanonico,
} from "@/lib/estado-conta-canonico"
import { payment } from "@/lib/mercadopago"
import { extrairPixQrDoPayment } from "@/lib/mp-pix"
import { prisma } from "@/lib/prisma"
import {
  IDADE_MIN_MS,
  reconciliarPreapprovalComTimeout,
} from "@/lib/reconcile-preapproval"
import { NextResponse } from "next/server"

const subscriptionSelect = {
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
  plan: {
    select: {
      id: true,
      nome: true,
      temDominioCustom: true,
    },
  },
} as const

/**
 * Status pós-checkout — SOMENTE LEITURA.
 *
 * Com attemptId / subscriptionId da sessão:
 *   statusCheckout vem EXCLUSIVAMENTE da PaymentAttempt (ou da subscription
 *   desta sessão no fallback cartão). Nunca de Account.status /
 *   estadoContaCanonico / assinatura anterior.
 *
 * Sem IDs (página /pagamento/pendente legada):
 *   ainda devolve estadoContaCanonico para o consumidor legado.
 */
export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const accountId = session.user.accountId
  const { searchParams } = new URL(request.url)
  const subscriptionIdParam = searchParams.get("subscriptionId")
  const attemptIdParam = searchParams.get("attemptId")

  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: {
      status: true,
      trialExpiraEm: true,
      subscriptions: {
        orderBy: { criadaEm: "desc" },
        take: 50,
        select: subscriptionSelect,
      },
    },
  })

  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 })
  }

  const subscriptions = account.subscriptions
  const estado = estadoContaCanonico(
    { status: account.status, trialExpiraEm: account.trialExpiraEm },
    subscriptions,
  )

  // ── Caminho da sessão de checkout: attempt / subscription desta tentativa ──
  if (attemptIdParam || subscriptionIdParam) {
    return responderStatusTentativa({
      attemptIdParam,
      subscriptionIdParam,
      accountStatus: account.status,
      estado,
      subscriptions,
    })
  }

  // ── Legado sem IDs (pagamento-confirmacao-client) ──
  return responderStatusContaLegado({
    account,
    accountId,
    subscriptions,
    estado,
  })
}

type SubStatusRow = SubscriptionAcesso & {
  criadaEm: Date
  mpPreapprovalId: string | null
}

function elegivelReconcileOnDemand(sub: {
  mpStatus: string | null
  mpPreapprovalId: string | null
  criadaEm: Date
}): boolean {
  const st = (sub.mpStatus ?? "").toLowerCase()
  if (st !== "authorized" && st !== "pending") return false
  if (!sub.mpPreapprovalId?.trim()) return false
  return Date.now() - sub.criadaEm.getTime() >= IDADE_MIN_MS
}

async function responderStatusTentativa(opts: {
  attemptIdParam: string | null
  subscriptionIdParam: string | null
  accountStatus: string
  estado: ReturnType<typeof estadoContaCanonico>
  subscriptions: SubStatusRow[]
}) {
  const {
    attemptIdParam,
    subscriptionIdParam,
  } = opts

  let accountStatus = opts.accountStatus
  let estado = opts.estado
  let subscriptions = opts.subscriptions

  let attempt = attemptIdParam
    ? await prisma.paymentAttempt.findUnique({
        where: { id: attemptIdParam },
        select: {
          id: true,
          subscriptionId: true,
          status: true,
          mpPaymentId: true,
          mpStatus: true,
          mpStatusDetail: true,
          expiraEm: true,
          metodoPagamento: true,
          motivo: true,
        },
      })
    : null

  if (attemptIdParam && !attempt) {
    return NextResponse.json(
      { error: "Tentativa não encontrada." },
      { status: 404 },
    )
  }

  const subscriptionId =
    attempt?.subscriptionId ?? subscriptionIdParam ?? null

  if (!subscriptionId) {
    return NextResponse.json(
      { error: "subscriptionId ou attemptId obrigatório." },
      { status: 400 },
    )
  }

  let subFoco = subscriptions.find((s) => s.id === subscriptionId)
  if (!subFoco) {
    return NextResponse.json(
      { error: "Assinatura não encontrada." },
      { status: 404 },
    )
  }

  // On-demand: authorized/pending há >3min → tenta sync com MP (timeout curto).
  if (elegivelReconcileOnDemand(subFoco)) {
    const r = await reconciliarPreapprovalComTimeout(subFoco.id)
    if (r.outcome === "timeout") {
      console.warn(
        "[checkout/status] reconcile on-demand timeout — respondendo status local",
        { subscriptionId: subFoco.id },
      )
    } else if (r.outcome === "synced") {
      const subMeta = await prisma.subscription.findUnique({
        where: { id: subFoco.id },
        select: { accountId: true },
      })
      if (subMeta) {
        const accountFresh = await prisma.account.findUnique({
          where: { id: subMeta.accountId },
          select: {
            status: true,
            trialExpiraEm: true,
            subscriptions: {
              orderBy: { criadaEm: "desc" },
              take: 50,
              select: subscriptionSelect,
            },
          },
        })
        if (accountFresh) {
          accountStatus = accountFresh.status
          subscriptions = accountFresh.subscriptions
          estado = estadoContaCanonico(
            {
              status: accountFresh.status,
              trialExpiraEm: accountFresh.trialExpiraEm,
            },
            subscriptions,
          )
          subFoco =
            subscriptions.find((s) => s.id === subscriptionId) ?? subFoco
          if (attempt) {
            const attemptFresh = await prisma.paymentAttempt.findUnique({
              where: { id: attempt.id },
              select: {
                id: true,
                subscriptionId: true,
                status: true,
                mpPaymentId: true,
                mpStatus: true,
                mpStatusDetail: true,
                expiraEm: true,
                metodoPagamento: true,
                motivo: true,
              },
            })
            if (attemptFresh) attempt = attemptFresh
          }
        }
      }
    }
  }

  // Se veio só subscriptionId: preferir attempt aberta/acreditada.
  // Ignora CANCELADO (troca de método Pix→cartão) para não herdar "recusado".
  if (!attempt) {
    const selectAttempt = {
      id: true,
      subscriptionId: true,
      status: true,
      mpPaymentId: true,
      mpStatus: true,
      mpStatusDetail: true,
      expiraEm: true,
      metodoPagamento: true,
    } as const

    const selectAttemptComMotivo = {
      ...selectAttempt,
      motivo: true,
    } as const

    attempt =
      (await prisma.paymentAttempt.findFirst({
        where: {
          subscriptionId,
          status: PaymentAttemptStatus.PENDENTE,
        },
        orderBy: { criadaEm: "desc" },
        select: selectAttemptComMotivo,
      })) ??
      (await prisma.paymentAttempt.findFirst({
        where: {
          subscriptionId,
          status: PaymentAttemptStatus.ACREDITADO,
        },
        orderBy: { criadaEm: "desc" },
        select: selectAttemptComMotivo,
      })) ??
      (await prisma.paymentAttempt.findFirst({
        where: {
          subscriptionId,
          status: {
            notIn: [PaymentAttemptStatus.CANCELADO],
          },
        },
        orderBy: { criadaEm: "desc" },
        select: selectAttemptComMotivo,
      }))
  }

  // Pacote: aplica compra proporcional se o payment já acreditou (dev sem webhook).
  if (attempt?.motivo === "PACOTE" && attempt.mpPaymentId) {
    const subPacote = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
      select: { accountId: true },
    })
    if (subPacote) {
      if (attempt.status === PaymentAttemptStatus.ACREDITADO) {
        const { aplicarPacoteAcreditado } = await import(
          "@/lib/pacotes-compra-server"
        )
        await aplicarPacoteAcreditado({
          accountId: subPacote.accountId,
          subscriptionId,
          paymentId: attempt.mpPaymentId,
          attemptId: attempt.id,
        })
      } else if (attempt.status === PaymentAttemptStatus.PENDENTE) {
        try {
          const data = await payment.get({ id: attempt.mpPaymentId })
          const st = (data.status ?? "").toLowerCase()
          const detail = (data.status_detail ?? "").toLowerCase()
          if (st === "approved" && detail === "accredited") {
            const { aplicarPacoteAcreditado } = await import(
              "@/lib/pacotes-compra-server"
            )
            await aplicarPacoteAcreditado({
              accountId: subPacote.accountId,
              subscriptionId,
              paymentId: attempt.mpPaymentId,
              attemptId: attempt.id,
            })
            attempt = {
              ...attempt,
              status: PaymentAttemptStatus.ACREDITADO,
              mpStatus: st,
              mpStatusDetail: detail,
            }
          }
        } catch {
          // segue com dados locais
        }
      }
    }
  }

  // Upgrade: se a diferença já acreditou e o intent ainda existe, aplica aqui
  // (cobre atraso/ausência de webhook em dev).
  const subUpgrade = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: { upgradeParaPlanoId: true, accountId: true },
  })
  if (subUpgrade?.upgradeParaPlanoId && attempt?.mpPaymentId) {
    if (attempt.status === PaymentAttemptStatus.ACREDITADO) {
      const { aplicarUpgradeAcreditado } = await import(
        "@/lib/mudanca-plano-server"
      )
      await aplicarUpgradeAcreditado({
        accountId: subUpgrade.accountId,
        subscriptionId,
        paymentId: attempt.mpPaymentId,
      })
    } else if (attempt.status === PaymentAttemptStatus.PENDENTE) {
      try {
        const data = await payment.get({ id: attempt.mpPaymentId })
        const st = (data.status ?? "").toLowerCase()
        const detail = (data.status_detail ?? "").toLowerCase()
        if (st === "approved" && detail === "accredited") {
          await prisma.paymentAttempt.update({
            where: { id: attempt.id },
            data: {
              status: PaymentAttemptStatus.ACREDITADO,
              mpStatus: st,
              mpStatusDetail: detail,
            },
          })
          const { aplicarUpgradeAcreditado } = await import(
            "@/lib/mudanca-plano-server"
          )
          await aplicarUpgradeAcreditado({
            accountId: subUpgrade.accountId,
            subscriptionId,
            paymentId: attempt.mpPaymentId,
          })
          attempt = {
            ...attempt,
            status: PaymentAttemptStatus.ACREDITADO,
            mpStatus: st,
            mpStatusDetail: detail,
          }
        }
      } catch {
        // segue com dados locais
      }
    }
  }

  let observacao: {
    status?: string | null
    statusDetail?: string | null
    expiresAt?: string | null
  } | null = null

  const paymentIdObs =
    attempt?.mpPaymentId?.trim() || subFoco.mpPaymentId?.trim() || null

  if (paymentIdObs) {
    try {
      const data = await payment.get({ id: paymentIdObs })
      const pix = extrairPixQrDoPayment(data)
      observacao = {
        status: data.status ?? null,
        statusDetail: data.status_detail ?? null,
        expiresAt:
          pix?.expiresAt ??
          data.date_of_expiration ??
          attempt?.expiraEm?.toISOString() ??
          null,
      }
    } catch (err) {
      console.error(
        "[checkout/status] Observação MP falhou (seguindo local)",
        err,
      )
      if (attempt) {
        observacao = {
          status: attempt.mpStatus,
          statusDetail: attempt.mpStatusDetail,
          expiresAt: attempt.expiraEm?.toISOString() ?? null,
        }
      }
    }
  } else if (attempt) {
    observacao = {
      status: attempt.mpStatus,
      statusDetail: attempt.mpStatusDetail,
      expiresAt: attempt.expiraEm?.toISOString() ?? null,
    }
  }

  // Sem tentativa e sem acreditação nesta subscription → ainda aguardando.
  // Nunca promove por estado da conta.
  const subscriptionAcreditada =
    !attempt && subscriptionTemPagamentoAcreditado(subFoco)

  const statusCheckout: StatusCheckoutDuravel = normalizarStatusCheckout({
    attemptStatus: attempt?.status ?? null,
    subscriptionAcreditada,
    observacao,
    mpStatusLocal: attempt?.mpStatus ?? subFoco.mpStatus ?? null,
  })

  const proxima = subFoco.proximaCobranca ?? subFoco.renovaEm ?? null
  const legado = mapearEstadoParaLegadoCheckout(estado.estado, statusCheckout)

  return NextResponse.json({
    statusCheckout,
    expiresAt: observacao?.expiresAt ?? attempt?.expiraEm?.toISOString() ?? null,
    subscriptionId: subFoco.id,
    attemptId: attempt?.id ?? null,
    attemptStatus: attempt?.status ?? null,
    // Campos de conta (somente leitura / legado) — NÃO alimentam statusCheckout
    accountStatus,
    subscriptionStatus: subFoco.status ?? null,
    mpStatus: attempt?.mpStatus ?? subFoco.mpStatus ?? null,
    metodoPagamento: subFoco.metodoPagamento ?? null,
    estado: estado.estado,
    temAcessoGeral: estado.temAcessoGeral,
    temAcessoDominio: estado.temAcessoDominio,
    mensagem: estado.mensagem,
    cta: estado.cta,
    planoNome: estado.planoNome,
    acessoProvisorioAte: estado.acessoProvisorioAte?.toISOString() ?? null,
    avisoRenovacao: estado.avisoRenovacao ?? false,
    precoPago: Number(subFoco.precoPagoNoMomento),
    proximaCobranca: proxima?.toISOString() ?? null,
    primeiraAtivacao: false,
    confirmado: legado.confirmado,
    acessoProvisorio: legado.acessoProvisorio,
    mensagemAcessoProvisorio: legado.acessoProvisorio
      ? (estado.mensagem ?? undefined)
      : undefined,
    aguardandoPix: legado.aguardandoPix,
    mensagemAguardandoPix: legado.aguardandoPix
      ? (estado.mensagem ?? undefined)
      : undefined,
    aguardandoConfirmacao: legado.aguardandoConfirmacao,
    mensagemAguardandoConfirmacao: legado.aguardandoConfirmacao
      ? (estado.mensagem ?? undefined)
      : undefined,
    rejeitado: legado.rejeitado,
    emRetry: legado.emRetry,
    error: legado.rejeitado
      ? (estado.mensagem ?? undefined)
      : legado.emRetry
        ? (estado.mensagem ?? undefined)
        : undefined,
  })
}

async function responderStatusContaLegado(opts: {
  account: {
    status: string
    trialExpiraEm: Date | null
    id?: string
  }
  accountId: string
  subscriptions: SubStatusRow[]
  estado: ReturnType<typeof estadoContaCanonico>
}) {
  let { account, subscriptions, estado } = opts
  const { accountId } = opts

  // On-demand no legado (/pagamento/pendente): sync a mais recente elegível.
  const candidata = subscriptions.find(elegivelReconcileOnDemand)
  if (candidata) {
    const r = await reconciliarPreapprovalComTimeout(candidata.id)
    if (r.outcome === "timeout") {
      console.warn(
        "[checkout/status] reconcile legado timeout — respondendo status local",
        { subscriptionId: candidata.id },
      )
    } else if (r.outcome === "synced") {
      const accountFresh = await prisma.account.findUnique({
        where: { id: accountId },
        select: {
          status: true,
          trialExpiraEm: true,
          subscriptions: {
            orderBy: { criadaEm: "desc" },
            take: 50,
            select: subscriptionSelect,
          },
        },
      })
      if (accountFresh) {
        account = accountFresh
        subscriptions = accountFresh.subscriptions
        estado = estadoContaCanonico(
          {
            status: accountFresh.status,
            trialExpiraEm: accountFresh.trialExpiraEm,
          },
          subscriptions,
        )
      }
    }
  }

  // Página /pagamento/pendente: statusCheckout espelha o canônico da conta
  // (não é o painel do checkout).
  // CANCELADO_COM_ACESSO + nova tentativa PENDENTE = ainda processando (Bug 5/6).
  const novaTentativaEmVoo =
    estado.estado === "CANCELADO_COM_ACESSO" &&
    subscriptions.some(
      (s) =>
        String(s.status) === "PENDENTE" &&
        Boolean(s.mpPreapprovalId?.trim() || s.mpPaymentId?.trim()),
    )

  let statusCheckout: StatusCheckoutDuravel = "aguardando"
  if (estado.estado === "ATIVO") {
    statusCheckout = "ativado"
  } else if (estado.estado === "CANCELADO_COM_ACESSO" && !novaTentativaEmVoo) {
    statusCheckout = "ativado"
  } else if (estado.estado === "RECUSADO") {
    statusCheckout = "recusado"
  } else if (
    estado.estado === "AGUARDANDO_PIX" ||
    estado.estado === "AGUARDANDO_CONFIRMACAO" ||
    estado.estado === "PROVISORIO" ||
    novaTentativaEmVoo
  ) {
    statusCheckout = "aguardando"
  }

  const subResumo =
    (estado.planoNome
      ? subscriptions.find((s) => s.plan.nome === estado.planoNome)
      : null) ??
    subscriptions[0] ??
    null

  const proxima = subResumo?.proximaCobranca ?? subResumo?.renovaEm ?? null
  const metodo = subResumo?.metodoPagamento ?? null
  const acreditadas = subscriptions.filter(subscriptionTemPagamentoAcreditado)
  const primeiraAtivacao =
    estado.estado === "ATIVO" && acreditadas.length <= 1

  const legado = mapearEstadoParaLegadoCheckout(estado.estado, statusCheckout)

  return NextResponse.json({
    statusCheckout,
    expiresAt: null,
    subscriptionId: subResumo?.id ?? null,
    attemptId: null,
    accountStatus: account.status,
    subscriptionStatus: subResumo?.status ?? null,
    mpStatus: subResumo?.mpStatus ?? null,
    metodoPagamento: metodo,
    estado: estado.estado,
    temAcessoGeral: estado.temAcessoGeral,
    temAcessoDominio: estado.temAcessoDominio,
    mensagem: estado.mensagem,
    cta: estado.cta,
    planoNome: estado.planoNome,
    acessoProvisorioAte: estado.acessoProvisorioAte?.toISOString() ?? null,
    avisoRenovacao: estado.avisoRenovacao ?? false,
    precoPago: subResumo ? Number(subResumo.precoPagoNoMomento) : null,
    proximaCobranca: proxima?.toISOString() ?? null,
    primeiraAtivacao,
    confirmado: legado.confirmado,
    acessoProvisorio: legado.acessoProvisorio,
    mensagemAcessoProvisorio: legado.acessoProvisorio
      ? (estado.mensagem ?? undefined)
      : undefined,
    aguardandoPix: legado.aguardandoPix,
    mensagemAguardandoPix: legado.aguardandoPix
      ? (estado.mensagem ?? undefined)
      : undefined,
    aguardandoConfirmacao: legado.aguardandoConfirmacao,
    mensagemAguardandoConfirmacao: legado.aguardandoConfirmacao
      ? (estado.mensagem ?? undefined)
      : undefined,
    rejeitado: legado.rejeitado,
    emRetry: legado.emRetry,
    error: legado.rejeitado
      ? (estado.mensagem ?? undefined)
      : legado.emRetry
        ? (estado.mensagem ?? undefined)
        : undefined,
  })
}

function mapearEstadoParaLegadoCheckout(
  estado: EstadoContaCanonico,
  statusCheckout: StatusCheckoutDuravel,
): {
  confirmado: boolean
  acessoProvisorio: boolean
  aguardandoPix: boolean
  aguardandoConfirmacao: boolean
  rejeitado: boolean
  emRetry: boolean
} {
  return {
    // No caminho da tentativa, confirmado = statusCheckout ativado (não ATIVO da conta).
    confirmado: statusCheckout === "ativado",
    acessoProvisorio: estado === "PROVISORIO",
    aguardandoPix:
      statusCheckout === "aguardando" && estado === "AGUARDANDO_PIX",
    aguardandoConfirmacao:
      (statusCheckout === "aguardando" || statusCheckout === "identificado") &&
      estado === "AGUARDANDO_CONFIRMACAO",
    rejeitado: statusCheckout === "recusado" || estado === "RECUSADO",
    emRetry: false,
  }
}
