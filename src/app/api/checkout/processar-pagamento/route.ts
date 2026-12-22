import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import {
  FinancialProcessStatus,
  FinancialProcessTipo,
  MetodoPagamento,
  SubscriptionStatus,
} from "@/generated/prisma/client"
import { auth } from "@/lib/auth"
import { resolverPrecoCheckout } from "@/lib/checkout-preco"
import {
  mensagemCheckoutBloqueado,
  podeAcessarCheckout,
} from "@/lib/checkout-guard"
import { resolverEstadoContaCanonico } from "@/lib/estado-conta-canonico-server"
import { processarTentativaPix } from "@/lib/payment-attempt"
import {
  ProcessoFinanceiroAbertoError,
  adquirirClaim,
  anexarAoClaimAberto,
  atualizarClaimIds,
  encerrarClaim,
  reconciliarClaimAberto,
  responderConflitoProcesso,
} from "@/lib/processo-financeiro/claim"
import { chaveOperacaoPreference } from "@/lib/processo-financeiro/rules"
import { prisma } from "@/lib/prisma"
import { buscarPlanoCheckout } from "@/lib/plano-fundador"
import { NextResponse } from "next/server"

const contaSelect = {
  email: true,
  nome: true,
  cpf: true,
  telefone: true,
  cep: true,
  logradouro: true,
  numero: true,
  createdAt: true,
  afiliadoIndicadorId: true,
} as const

function soDigitos(valor: unknown): string {
  return typeof valor === "string" ? valor.replace(/\D/g, "") : ""
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const resolvido = await resolverEstadoContaCanonico(session.user.accountId)
  if (!resolvido) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 })
  }

  const body = await request.json()
  const {
    formData: formDataRaw,
    preferenceId,
    planId,
    cupom,
    codigoAfiliado,
    deviceSessionId,
    forcarNovaAposExpiracao,
  } = body as {
    formData?: Record<string, unknown>
    preferenceId?: string | null
    planId?: string
    cupom?: string | null
    codigoAfiliado?: string | null
    deviceSessionId?: string
    forcarNovaAposExpiracao?: boolean
  }

  if (!planId) {
    return NextResponse.json({ error: "Dados incompletos." }, { status: 400 })
  }

  // Regeneração após Pix expirado: permite AGUARDANDO_PIX na mesma subscription.
  const regenerandoExpirado = Boolean(forcarNovaAposExpiracao)
  if (
    !podeAcessarCheckout(resolvido.estado.estado) &&
    !(
      regenerandoExpirado &&
      resolvido.estado.estado === "AGUARDANDO_PIX"
    )
  ) {
    return NextResponse.json(
      {
        error: mensagemCheckoutBloqueado(resolvido.estado.estado),
        code: "CHECKOUT_BLOQUEADO",
        estado: resolvido.estado.estado,
      },
      { status: 403 },
    )
  }

  const formData: Record<string, unknown> = {
    ...(formDataRaw && typeof formDataRaw === "object" ? formDataRaw : {}),
  }

  if (!formData.payment_method_id) {
    formData.payment_method_id = "pix"
  }

  const [plano, account] = await Promise.all([
    buscarPlanoCheckout(planId, session.user.accountId),
    prisma.account.findUnique({
      where: { id: session.user.accountId },
      select: contaSelect,
    }),
  ])

  if (!plano) {
    return NextResponse.json({ error: "Plano não encontrado." }, { status: 404 })
  }

  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 })
  }

  const payerObj =
    formData.payer && typeof formData.payer === "object"
      ? (formData.payer as {
          identification?: { type?: string; number?: string }
        })
      : undefined
  const cpfForm = soDigitos(payerObj?.identification?.number)
  if (cpfForm.length === 11 && soDigitos(account.cpf).length !== 11) {
    await prisma.account.update({
      where: { id: session.user.accountId },
      data: { cpf: cpfForm },
    })
    account.cpf = cpfForm
  }

  const cpfEfetivo = soDigitos(account.cpf) || cpfForm
  if (formData.payment_method_id === "pix" && cpfEfetivo.length !== 11) {
    return NextResponse.json(
      { error: "Informe um CPF válido para gerar o Pix." },
      { status: 400 },
    )
  }

  if (formData.payment_method_id === "pix" && cpfEfetivo.length === 11) {
    formData.payer = {
      ...(typeof formData.payer === "object" && formData.payer
        ? formData.payer
        : {}),
      email: account.email,
      identification: { type: "CPF", number: cpfEfetivo },
    }
  }

  let desconto = 0
  if (cupom) {
    const cupomValidado = await prisma.cupom.findFirst({
      where: {
        codigo: cupom.toUpperCase(),
        ativo: true,
        OR: [{ validade: null }, { validade: { gt: new Date() } }],
      },
    })
    if (cupomValidado) desconto = Number(cupomValidado.desconto)
  }
  const precoResolvido = await resolverPrecoCheckout(plano, desconto)
  const precoFinalArredondado = precoResolvido.precoComCupom

  if (codigoAfiliado && !account.afiliadoIndicadorId) {
    const afiliado = await prisma.afiliado.findUnique({
      where: { codigoIndicacao: codigoAfiliado.toUpperCase() },
    })
    if (afiliado && afiliado.email !== account.email) {
      await prisma.account.update({
        where: { id: session.user.accountId },
        data: { afiliadoIndicadorId: afiliado.id },
      })
    }
  }

  const prefId =
    typeof preferenceId === "string" && preferenceId.trim()
      ? preferenceId.trim()
      : null

  // Subscription estável: reutiliza PENDENTE do plano (mesmo após Pix expirado).
  // Nunca cria segunda subscription só porque o Pix expirou.
  let subscription = await prisma.subscription.findFirst({
    where: {
      accountId: session.user.accountId,
      planId: plano.id,
      status: SubscriptionStatus.PENDENTE,
      mpPreapprovalId: null,
    },
    include: { plan: true },
    orderBy: { criadaEm: "desc" },
  })

  if (!subscription) {
    subscription = await prisma.subscription.create({
      data: {
        accountId: session.user.accountId,
        planId: plano.id,
        precoPagoNoMomento: precoFinalArredondado,
        status: SubscriptionStatus.PENDENTE,
        ...(prefId ? { mpPreferenceId: prefId } : {}),
        metodoPagamento: MetodoPagamento.PIX,
        campanhaId:
          precoResolvido.origem === "campanha"
            ? (precoResolvido.campanhaId ?? null)
            : null,
      },
      include: { plan: true },
    })
  } else {
    const updates: {
      precoPagoNoMomento?: number
      mpPreferenceId?: string
      metodoPagamento?: MetodoPagamento
      campanhaId?: string | null
    } = {}
    updates.precoPagoNoMomento = precoFinalArredondado
    updates.campanhaId =
      precoResolvido.origem === "campanha"
        ? (precoResolvido.campanhaId ?? null)
        : null
    if (prefId && !subscription.mpPreferenceId) {
      updates.mpPreferenceId = prefId
    }
    if (subscription.metodoPagamento !== MetodoPagamento.PIX) {
      updates.metodoPagamento = MetodoPagamento.PIX
    }
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: updates,
    })
    Object.assign(subscription, updates)
  }

  try {
    await reconciliarClaimAberto(session.user.accountId)

    let claim = await anexarAoClaimAberto({
      accountId: session.user.accountId,
      tipo: FinancialProcessTipo.PAYMENT,
      subscriptionId: subscription.id,
      mpPreferenceId: prefId ?? subscription.mpPreferenceId,
      mpPaymentId: subscription.mpPaymentId,
    })

    if (!claim) {
      const acq = await adquirirClaim({
        accountId: session.user.accountId,
        tipo: FinancialProcessTipo.PAYMENT,
        operationKey: chaveOperacaoPreference(session.user.accountId),
        subscriptionId: subscription.id,
      })
      if (!acq.acquired) {
        throw new ProcessoFinanceiroAbertoError(acq.claim, acq.existing)
      }
      claim = acq.claim
    }

    const result = await processarTentativaPix({
      accountId: session.user.accountId,
      subscriptionId: subscription.id,
      valor: precoFinalArredondado,
      planoNome: subscription.plan.nome,
      account: {
        ...account,
        cpf: account.cpf ?? cpfEfetivo,
      },
      formData,
      deviceSessionId:
        typeof deviceSessionId === "string" ? deviceSessionId : undefined,
      forcarNovaAposExpiracao: Boolean(forcarNovaAposExpiracao),
    })

    if (result.paymentId) {
      await atualizarClaimIds(claim.id, {
        tipo: FinancialProcessTipo.PAYMENT,
        mpPaymentId: String(result.paymentId),
        subscriptionId: subscription.id,
      })
    }

    if (result.status === "rejected") {
      await encerrarClaim(claim.id, FinancialProcessStatus.FALHOU, {
        mpPaymentId: result.paymentId ? String(result.paymentId) : null,
        subscriptionId: subscription.id,
      })
      return NextResponse.json({
        status: "rejected",
        paymentId: result.paymentId,
        attemptId: result.attemptId,
        reconciled: result.reconciled,
      })
    }

    return NextResponse.json({
      status: "pending",
      paymentId: result.paymentId,
      mpStatus: result.mpStatus,
      reconciled: result.reconciled,
      subscriptionId: subscription.id,
      attemptId: result.attemptId,
      novaTentativa: result.novaTentativa,
      ...(result.pix ? { pix: result.pix } : {}),
    })
  } catch (error) {
    if (error instanceof ProcessoFinanceiroAbertoError) {
      const resolvidoConflito = await responderConflitoProcesso(
        session.user.accountId,
        error,
      )
      if (resolvidoConflito.kind === "conflito" && error.existing?.paymentId) {
        return NextResponse.json(
          {
            status: "pending",
            paymentId: error.existing.paymentId,
            ...resolvidoConflito.body,
          },
          { status: resolvidoConflito.status },
        )
      }
      return NextResponse.json(resolvidoConflito.body, {
        status: resolvidoConflito.status,
      })
    }
    console.error("[checkout] Erro ao processar pagamento:", error)
    return NextResponse.json({ error: "Erro ao processar pagamento." }, { status: 500 })
  }
}
