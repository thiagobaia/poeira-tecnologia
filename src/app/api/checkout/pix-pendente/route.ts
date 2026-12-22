import {
  MetodoPagamento,
  PaymentAttemptStatus,
  SubscriptionStatus,
} from "@/generated/prisma/client"
import { auth } from "@/lib/auth"
import { payment } from "@/lib/mercadopago"
import { extrairPixQrDoPayment } from "@/lib/mp-pix"
import { buscarTentativaPixAberta } from "@/lib/payment-attempt"
import { tentativaExpiradaPorData } from "@/lib/payment-attempt/rules"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

/**
 * Recupera o QR Pix da tentativa aberta (PaymentAttempt primeiro; legado fallback).
 * NÃO cria Payment novo. NÃO ativa o plano.
 */
export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const accountId = session.user.accountId
  const { searchParams } = new URL(request.url)
  const planId = searchParams.get("planId")

  const subscription = await prisma.subscription.findFirst({
    where: {
      accountId,
      status: SubscriptionStatus.PENDENTE,
      metodoPagamento: MetodoPagamento.PIX,
      ...(planId ? { planId } : {}),
    },
    orderBy: { criadaEm: "desc" },
    select: {
      id: true,
      mpPaymentId: true,
      mpStatus: true,
      planId: true,
    },
  })

  if (!subscription) {
    return NextResponse.json({ pix: null })
  }

  // Preferência: PaymentAttempt aberta.
  const attempt = await buscarTentativaPixAberta(subscription.id)

  if (attempt?.mpPaymentId) {
    if (tentativaExpiradaPorData(attempt.expiraEm)) {
      await prisma.paymentAttempt.update({
        where: { id: attempt.id },
        data: { status: PaymentAttemptStatus.EXPIRADO },
      })
      return NextResponse.json({
        pix: null,
        expirado: true,
        subscriptionId: subscription.id,
        attemptId: attempt.id,
      })
    }

    const localPix =
      attempt.pixQrCode || attempt.pixQrCodeBase64
        ? {
            qrCode: attempt.pixQrCode ?? "",
            qrCodeBase64: attempt.pixQrCodeBase64 ?? "",
            ...(attempt.pixTicketUrl
              ? { ticketUrl: attempt.pixTicketUrl }
              : {}),
            ...(attempt.expiraEm
              ? { expiresAt: attempt.expiraEm.toISOString() }
              : {}),
          }
        : null

    try {
      const data = await payment.get({ id: attempt.mpPaymentId })
      const status = (data.status ?? "").toLowerCase()
      const detail = (data.status_detail ?? "").toLowerCase()
      if (
        status === "rejected" ||
        status === "cancelled" ||
        status === "canceled"
      ) {
        await prisma.paymentAttempt.update({
          where: { id: attempt.id },
          data: {
            status: PaymentAttemptStatus.RECUSADO,
            mpStatus: status,
            mpStatusDetail: detail || undefined,
          },
        })
        return NextResponse.json({
          pix: null,
          subscriptionId: subscription.id,
          attemptId: attempt.id,
        })
      }
      if (status === "approved" && detail === "accredited") {
        return NextResponse.json({
          pix: null,
          acreditado: true,
          subscriptionId: subscription.id,
          attemptId: attempt.id,
        })
      }

      const pix = extrairPixQrDoPayment(data) ?? localPix
      if (!pix) {
        return NextResponse.json({
          pix: null,
          subscriptionId: subscription.id,
          attemptId: attempt.id,
        })
      }

      return NextResponse.json({
        pix,
        paymentId: data.id ?? attempt.mpPaymentId,
        subscriptionId: subscription.id,
        attemptId: attempt.id,
        mpStatus: data.status ?? attempt.mpStatus,
        planId: subscription.planId,
      })
    } catch (err) {
      console.error("[checkout] Falha ao recuperar Pix (attempt)", {
        attemptId: attempt.id,
        err,
      })
      if (localPix) {
        return NextResponse.json({
          pix: localPix,
          paymentId: attempt.mpPaymentId,
          subscriptionId: subscription.id,
          attemptId: attempt.id,
          planId: subscription.planId,
        })
      }
      return NextResponse.json(
        { error: "Não foi possível recuperar o Pix." },
        { status: 502 },
      )
    }
  }

  // Fallback legado: Subscription.mpPaymentId sem PaymentAttempt aberta.
  if (!subscription.mpPaymentId) {
    return NextResponse.json({ pix: null, subscriptionId: subscription.id })
  }

  const mp = (subscription.mpStatus ?? "").trim().toLowerCase()
  if (mp === "rejected" || mp === "cancelled" || mp === "canceled") {
    return NextResponse.json({ pix: null, subscriptionId: subscription.id })
  }

  try {
    const data = await payment.get({ id: subscription.mpPaymentId })
    const status = (data.status ?? "").toLowerCase()
    const detail = (data.status_detail ?? "").toLowerCase()
    if (
      status === "rejected" ||
      status === "cancelled" ||
      status === "canceled"
    ) {
      return NextResponse.json({ pix: null, subscriptionId: subscription.id })
    }
    if (status === "approved" && detail === "accredited") {
      return NextResponse.json({
        pix: null,
        acreditado: true,
        subscriptionId: subscription.id,
      })
    }
    if (mp === "accredited") {
      return NextResponse.json({
        pix: null,
        acreditado: true,
        subscriptionId: subscription.id,
      })
    }

    const pix = extrairPixQrDoPayment(data)
    if (!pix) {
      return NextResponse.json({ pix: null, subscriptionId: subscription.id })
    }

    return NextResponse.json({
      pix,
      paymentId: data.id ?? subscription.mpPaymentId,
      subscriptionId: subscription.id,
      mpStatus: data.status ?? subscription.mpStatus,
      planId: subscription.planId,
    })
  } catch (err) {
    console.error("[checkout] Falha ao recuperar Pix pendente (legado)", {
      mpPaymentId: subscription.mpPaymentId,
      err,
    })
    return NextResponse.json(
      { error: "Não foi possível recuperar o Pix." },
      { status: 502 },
    )
  }
}
