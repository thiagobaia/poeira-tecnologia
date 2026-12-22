/**
 * Abandona a tentativa Pix aberta para trocar de método (Pix → cartão).
 *
 * - Marca PaymentAttempt como CANCELADO (preserva mpPaymentId e chave).
 * - Mantém a mesma Subscription PENDENTE (não cancela).
 * - Limpa mpPaymentId da subscription/claim para o cartão reutilizar a sub.
 * - Nunca deixa duas tentativas PENDENTE (índice parcial).
 * - Se já pago/acreditado, não abandona — devolve ativado.
 */

import {
  FinancialProcessStatus,
  MetodoPagamento,
  PaymentAttemptStatus,
  SubscriptionStatus,
} from "@/generated/prisma/client"
import { pagamentoAcreditado } from "@/lib/mp-cobranca-status"
import { payment } from "@/lib/mercadopago"
import { prisma } from "@/lib/prisma"

export type ResultadoAbandonarPixTroca =
  | {
      ok: true
      outcome: "abandonado"
      subscriptionId: string
      attemptId: string
    }
  | {
      ok: true
      outcome: "ativado"
      subscriptionId: string
      attemptId: string
      paymentId: string
    }
  | { ok: false; error: string; code?: string }

export async function abandonarTentativaPixParaTrocaMetodo(opts: {
  accountId: string
  subscriptionId?: string | null
  attemptId?: string | null
}): Promise<ResultadoAbandonarPixTroca> {
  const attempt = await localizarTentativaPixAberta(opts)

  if (!attempt) {
    return {
      ok: true,
      outcome: "abandonado",
      subscriptionId: opts.subscriptionId ?? "",
      attemptId: opts.attemptId ?? "",
    }
  }

  if (attempt.status === PaymentAttemptStatus.ACREDITADO) {
    return {
      ok: true,
      outcome: "ativado",
      subscriptionId: attempt.subscriptionId,
      attemptId: attempt.id,
      paymentId: attempt.mpPaymentId ?? "",
    }
  }

  if (
    attempt.status === PaymentAttemptStatus.CANCELADO ||
    attempt.status === PaymentAttemptStatus.EXPIRADO ||
    attempt.status === PaymentAttemptStatus.RECUSADO
  ) {
    return {
      ok: true,
      outcome: "abandonado",
      subscriptionId: attempt.subscriptionId,
      attemptId: attempt.id,
    }
  }

  const paymentId = attempt.mpPaymentId?.trim() || null

  if (paymentId) {
    let paymentData: Awaited<ReturnType<typeof payment.get>> | null = null
    try {
      paymentData = await payment.get({ id: paymentId })
    } catch (err) {
      console.error("[payment-attempt] GET ao abandonar Pix falhou", {
        paymentId,
        err,
      })
    }

    if (paymentData && pagamentoAcreditado(paymentData)) {
      const { ativarSubscriptionAposPagamentoAcreditado } = await import(
        "@/lib/ativar-subscription-acreditada"
      )
      const renovaEm = new Date()
      renovaEm.setMonth(renovaEm.getMonth() + 1)
      await ativarSubscriptionAposPagamentoAcreditado(
        opts.accountId,
        attempt.subscriptionId,
        {
          mpPaymentId: paymentId,
          mpStatus: "accredited",
          proximaCobranca: renovaEm,
          renovaEm,
        },
      )
      await prisma.paymentAttempt.update({
        where: { id: attempt.id },
        data: {
          status: PaymentAttemptStatus.ACREDITADO,
          mpStatus: "accredited",
          mpStatusDetail: paymentData.status_detail ?? "accredited",
        },
      })
      return {
        ok: true,
        outcome: "ativado",
        subscriptionId: attempt.subscriptionId,
        attemptId: attempt.id,
        paymentId,
      }
    }

    const statusMp = (paymentData?.status ?? "").toLowerCase()
    if (statusMp === "approved") {
      return {
        ok: false,
        error:
          "O pagamento já foi aprovado e não pode ser cancelado. Aguarde a confirmação.",
        code: "PAGAMENTO_APROVADO",
      }
    }

    if (
      statusMp !== "cancelled" &&
      statusMp !== "canceled" &&
      statusMp !== "rejected"
    ) {
      try {
        await payment.cancel({ id: paymentId })
      } catch (err) {
        console.error("[payment-attempt] cancel ao abandonar Pix falhou", {
          paymentId,
          err,
        })
      }

      try {
        const confirm = await payment.get({ id: paymentId })
        if (pagamentoAcreditado(confirm)) {
          const { ativarSubscriptionAposPagamentoAcreditado } = await import(
            "@/lib/ativar-subscription-acreditada"
          )
          const renovaEm = new Date()
          renovaEm.setMonth(renovaEm.getMonth() + 1)
          await ativarSubscriptionAposPagamentoAcreditado(
            opts.accountId,
            attempt.subscriptionId,
            {
              mpPaymentId: paymentId,
              mpStatus: "accredited",
              proximaCobranca: renovaEm,
              renovaEm,
            },
          )
          await prisma.paymentAttempt.update({
            where: { id: attempt.id },
            data: {
              status: PaymentAttemptStatus.ACREDITADO,
              mpStatus: "accredited",
              mpStatusDetail: confirm.status_detail ?? "accredited",
            },
          })
          return {
            ok: true,
            outcome: "ativado",
            subscriptionId: attempt.subscriptionId,
            attemptId: attempt.id,
            paymentId,
          }
        }
        const confirmStatus = (confirm.status ?? "").toLowerCase()
        if (confirmStatus === "approved") {
          return {
            ok: false,
            error:
              "O pagamento foi aprovado no Mercado Pago e não pode ser cancelado. Aguarde a confirmação.",
            code: "PAGAMENTO_APROVADO",
          }
        }
      } catch (err) {
        console.error("[payment-attempt] GET pós-cancel abandonar falhou", {
          paymentId,
          err,
        })
      }
    }
  }

  // Terminaliza a attempt (libera índice parcial) — preserva paymentId e chave.
  await prisma.paymentAttempt.update({
    where: { id: attempt.id },
    data: {
      status: PaymentAttemptStatus.CANCELADO,
      mpStatus: "canceled",
    },
  })

  // Mesma Subscription: só limpa ponteiro legado para o cartão reutilizar.
  await prisma.subscription.updateMany({
    where: {
      id: attempt.subscriptionId,
      accountId: opts.accountId,
      status: SubscriptionStatus.PENDENTE,
    },
    data: {
      mpPaymentId: null,
      mpStatus: null,
      metodoPagamento: MetodoPagamento.CARTAO,
    },
  })

  // Upgrade ATIVA: encerra intent da diferença Pix para liberar troca de método.
  await prisma.subscription.updateMany({
    where: {
      id: attempt.subscriptionId,
      accountId: opts.accountId,
      status: SubscriptionStatus.ATIVA,
      upgradeParaPlanoId: { not: null },
    },
    data: {
      upgradeParaPlanoId: null,
    },
  })

  const claim = await prisma.financialProcessClaim.findFirst({
    where: {
      accountId: opts.accountId,
      status: FinancialProcessStatus.ABERTO,
    },
  })
  if (claim) {
    await prisma.financialProcessClaim.update({
      where: { id: claim.id },
      data: {
        mpPaymentId: null,
        subscriptionId: attempt.subscriptionId,
      },
    })
  }

  return {
    ok: true,
    outcome: "abandonado",
    subscriptionId: attempt.subscriptionId,
    attemptId: attempt.id,
  }
}

async function localizarTentativaPixAberta(opts: {
  accountId: string
  subscriptionId?: string | null
  attemptId?: string | null
}) {
  if (opts.attemptId) {
    const byId = await prisma.paymentAttempt.findUnique({
      where: { id: opts.attemptId },
      select: {
        id: true,
        subscriptionId: true,
        status: true,
        mpPaymentId: true,
        metodoPagamento: true,
        subscription: { select: { accountId: true } },
      },
    })
    if (
      byId &&
      byId.subscription.accountId === opts.accountId &&
      byId.metodoPagamento === MetodoPagamento.PIX
    ) {
      return byId
    }
  }

  if (opts.subscriptionId) {
    const aberta = await prisma.paymentAttempt.findFirst({
      where: {
        subscriptionId: opts.subscriptionId,
        metodoPagamento: MetodoPagamento.PIX,
        status: PaymentAttemptStatus.PENDENTE,
        subscription: { accountId: opts.accountId },
      },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        subscriptionId: true,
        status: true,
        mpPaymentId: true,
        metodoPagamento: true,
        subscription: { select: { accountId: true } },
      },
    })
    if (aberta) return aberta
  }

  return prisma.paymentAttempt.findFirst({
    where: {
      metodoPagamento: MetodoPagamento.PIX,
      status: PaymentAttemptStatus.PENDENTE,
      subscription: {
        accountId: opts.accountId,
        status: SubscriptionStatus.PENDENTE,
      },
    },
    orderBy: { criadaEm: "desc" },
    select: {
      id: true,
      subscriptionId: true,
      status: true,
      mpPaymentId: true,
      metodoPagamento: true,
      subscription: { select: { accountId: true } },
    },
  })
}
