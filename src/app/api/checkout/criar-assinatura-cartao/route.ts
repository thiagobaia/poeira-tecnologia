import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import {
  AccountStatus,
  FinancialProcessStatus,
  FinancialProcessTipo,
  MetodoPagamento,
  PaymentAttemptStatus,
  SubscriptionStatus,
} from "@/generated/prisma/client"
import { abrirAcessoProvisorioCartao } from "@/lib/acesso-provisorio-franquia-server"
import { auth } from "@/lib/auth"
import { resolverPrecoCheckout } from "@/lib/checkout-preco"
import {
  mensagemCheckoutBloqueado,
  podeAcessarCheckout,
} from "@/lib/checkout-guard"
import { congelarExtrasAlemDoPlanoBase } from "@/lib/congelar-extras"
import { valorMensalConta } from "@/lib/conta-valor"
import { resolverEstadoContaCanonico } from "@/lib/estado-conta-canonico-server"
import {
  cancelarPreapprovalMp,
  consultarCobrancaMaisRecenteDoPreapproval,
  criarAssinaturaRecorrente,
  invoice,
  mensagemErroMp,
  mensagemRecusaMp,
  payment,
  preapproval,
} from "@/lib/mercadopago"
import {
  cobraRecusada,
  mpStatusRecusaCobranca,
  mpStatusRejeicaoDefinitiva,
} from "@/lib/mp-cobranca-status"
import { recusarCobrancaCartaoLocal } from "@/lib/acesso-provisorio-server"
import {
  atualizarTentativaCartaoAposPreapproval,
  garantirTentativaCartaoAberta,
} from "@/lib/payment-attempt"
import {
  ProcessoFinanceiroAbertoError,
  anexarAoClaimAberto,
  atualizarClaimIds,
  adquirirClaim,
  encerrarClaim,
  reconciliarClaimAberto,
  responderConflitoProcesso,
} from "@/lib/processo-financeiro/claim"
import {
  chaveOperacaoPreference,
  chaveOperacaoPreapproval,
} from "@/lib/processo-financeiro/rules"
import { prisma } from "@/lib/prisma"
import { buscarPlanoCheckout } from "@/lib/plano-fundador"
import { NextResponse } from "next/server"

type AvaliacaoPreapprovalReuso = {
  vivo: boolean
  statusMp: string | null
  motivoMorte?: string
}

function cobrancaMpRecusada(status?: string | null, detail?: string | null) {
  const s = (status ?? "").trim().toLowerCase()
  const d = (detail ?? "").trim().toLowerCase()
  if (
    s === "rejected" ||
    s === "cancelled" ||
    s === "canceled" ||
    cobraRecusada(s) ||
    mpStatusRejeicaoDefinitiva(s)
  ) {
    return true
  }
  return Boolean(d) && (cobraRecusada(d) || mpStatusRejeicaoDefinitiva(d))
}

/**
 * Só reusa PreApproval que ainda pode cobrar.
 * authorized/pending = vigente; cancelled/finished/404/última cobrança
 * rejected = morto (não bloqueia nova tentativa).
 *
 * Fail-closed na 1ª cobrança: sinal local de recusa/CANCELADA ou cobrança
 * rejected no MP → morto. Nunca reusa sem logar o resultado.
 */
async function avaliarPreapprovalParaReuso(
  preapprovalId: string,
  opts: {
    mpStatus?: string | null
    mpPaymentId?: string | null
    subscriptionStatus?: SubscriptionStatus
    accountId?: string
    subscriptionId?: string
    jaAcreditado?: boolean
  } = {},
): Promise<AvaliacaoPreapprovalReuso> {
  // Tentativa anterior já marcada como falha no banco — não reusa.
  if (
    !opts.jaAcreditado &&
    (cobraRecusada(opts.mpStatus) ||
      mpStatusRejeicaoDefinitiva(opts.mpStatus) ||
      opts.subscriptionStatus === SubscriptionStatus.CANCELADA)
  ) {
    return {
      vivo: false,
      statusMp: null,
      motivoMorte: cobraRecusada(opts.mpStatus)
        ? "ultima_cobranca_rejected"
        : opts.subscriptionStatus === SubscriptionStatus.CANCELADA
          ? "subscription_cancelada"
          : "ultima_cobranca_rejected",
    }
  }

  let statusMp: string | null = null
  try {
    const data = await preapproval.get({ id: preapprovalId })
    statusMp = data.status != null ? String(data.status).toLowerCase() : null

    // summarized.semaphore / last charge — quando o MP expõe.
    const summarized = (
      data as {
        summarized?: {
          semaphore?: string | null
          last_charged_date?: string | null
        }
      }
    ).summarized
    const semaphore = (summarized?.semaphore ?? "").toLowerCase()
    if (semaphore === "red" || semaphore === "yellow_rejected") {
      return {
        vivo: false,
        statusMp,
        motivoMorte: "ultima_cobranca_rejected",
      }
    }
  } catch (err) {
    console.log("[checkout] PreApproval GET falhou (tratado como morto)", {
      preapprovalId,
      mensagem: mensagemErroMp(err),
    })
    return { vivo: false, statusMp: null, motivoMorte: "nao_encontrado" }
  }

  if (
    statusMp === "cancelled" ||
    statusMp === "canceled" ||
    statusMp === "finished"
  ) {
    return { vivo: false, statusMp, motivoMorte: statusMp }
  }

  if (statusMp !== "authorized" && statusMp !== "pending") {
    return {
      vivo: false,
      statusMp,
      motivoMorte: statusMp ?? "status_invalido",
    }
  }

  if (opts.mpPaymentId?.trim()) {
    try {
      const pay = await payment.get({ id: opts.mpPaymentId })
      const payStatus = (pay.status ?? "").toLowerCase()
      const payDetail =
        pay.status_detail != null ? String(pay.status_detail) : null
      if (cobrancaMpRecusada(payStatus, payDetail)) {
        return {
          vivo: false,
          statusMp,
          motivoMorte: "ultima_cobranca_rejected",
        }
      }
    } catch (err) {
      console.log("[checkout] payment GET na avaliação de PreApproval falhou", {
        paymentId: opts.mpPaymentId,
        mensagem: mensagemErroMp(err),
      })
      // Fail-closed: sem ler o payment, assume vivo (não cria outro PA).
      return { vivo: true, statusMp }
    }
  }

  // Payments ligados à subscription (external_reference) — captura recusa
  // mesmo quando invoice.search vem vazio.
  if (opts.accountId && opts.subscriptionId && !opts.jaAcreditado) {
    try {
      const externalReference = `${opts.accountId}|${opts.subscriptionId}`
      const paySearch = await payment.search({
        options: {
          external_reference: externalReference,
          sort: "date_created",
          criteria: "desc",
          limit: 5,
        } as never,
      })
      const maisRecente = paySearch.results?.[0]
      if (maisRecente) {
        const payStatus = (maisRecente.status ?? "").toLowerCase()
        const payDetail =
          maisRecente.status_detail != null
            ? String(maisRecente.status_detail)
            : null
        if (cobrancaMpRecusada(payStatus, payDetail)) {
          return {
            vivo: false,
            statusMp,
            motivoMorte: "ultima_cobranca_rejected",
          }
        }
      }
    } catch (err) {
      console.log(
        "[checkout] payment.search na avaliação de PreApproval falhou",
        {
          preapprovalId,
          mensagem: mensagemErroMp(err),
        },
      )
    }
  }

  try {
    const search = await invoice.search({
      options: {
        preapproval_id: preapprovalId,
        offset: 0,
      } as never,
    })
    const results = [...(search.results ?? [])].sort((a, b) => {
      const da = a.debit_date ? Date.parse(String(a.debit_date)) : 0
      const db = b.debit_date ? Date.parse(String(b.debit_date)) : 0
      return db - da
    })
    const ultima = results[0]
    if (ultima) {
      const invStatus = (ultima.status ?? "").toLowerCase()
      if (
        invStatus === "rejected" ||
        invStatus === "cancelled" ||
        invStatus === "canceled"
      ) {
        return {
          vivo: false,
          statusMp,
          motivoMorte: "ultima_cobranca_rejected",
        }
      }
      // Invoice pending/scheduled/processed → cobrança em voo → vivo.
    }
    // Authorized sem invoice ainda: 1ª cobrança pode estar a caminho.
    // Tratar como VIVO — não CREATE outro preapproval.
  } catch (err) {
    console.log("[checkout] invoice.search na avaliação de PreApproval falhou", {
      preapprovalId,
      mensagem: mensagemErroMp(err),
    })
    // Fail-closed: sem conseguir ler invoices, assume vivo (não empilha PA).
  }

  return { vivo: true, statusMp }
}

/** Limpa id morto no banco e cancela no MP se ainda estiver authorized/pending. */
async function descartarPreapprovalMorto({
  subscriptionId,
  preapprovalId,
  statusMp,
  motivoMorte,
}: {
  subscriptionId: string
  preapprovalId: string
  statusMp: string | null
  motivoMorte?: string
}) {
  console.log("[checkout] PreApproval morto — não reusar; seguindo para CREATE", {
    subscriptionId,
    preapprovalId,
    statusMp,
    motivoMorte,
  })

  if (statusMp === "authorized" || statusMp === "pending") {
    try {
      await cancelarPreapprovalMp(preapprovalId)
    } catch (err) {
      console.log("[checkout] cancelar PreApproval morto falhou (segue CREATE)", {
        preapprovalId,
        mensagem: mensagemErroMp(err),
      })
    }
  }

  await prisma.subscription.update({
    where: { id: subscriptionId },
    data: { mpPreapprovalId: null },
  })
}

/**
 * Troca de plano reusando PreApproval authorized existente.
 *
 * NÃO ativa por `authorized`. Ativação canônica = payment approved+accredited.
 *
 * Exceção de continuidade: se já existe outra subscription ATIVA com
 * `mpStatus === "accredited"`, migra o plano pago (copia a prova accredited)
 * para a nova linha — não é ativação por preapproval.
 */
async function concluirTrocaDePlanoComPreapprovalExistente({
  accountId,
  subscriptionId,
  mpPreapprovalId,
  mpCardBrand,
  proximaCobranca,
  renovaEm,
}: {
  accountId: string
  subscriptionId: string
  mpPreapprovalId: string
  mpStatus?: string
  mpCardBrand?: string
  proximaCobranca?: Date
  renovaEm?: Date
}) {
  const anteriorPaga = await prisma.subscription.findFirst({
    where: {
      accountId,
      status: SubscriptionStatus.ATIVA,
      id: { not: subscriptionId },
      mpStatus: "accredited",
    },
    orderBy: { criadaEm: "desc" },
    select: {
      id: true,
      mpPaymentId: true,
      mpStatus: true,
      mpCardLastFour: true,
      mpCardBrand: true,
      proximaCobranca: true,
      renovaEm: true,
    },
  })

  if (!anteriorPaga) {
    // 1ª cobrança / nunca accredited — só metadados (já persistidos no update).
    // Subscription permanece PENDENTE. NÃO seta Account ATIVO.
    console.log(
      "[checkout] PreApproval reusado sem accredited anterior — aguardando payment",
      { accountId, subscriptionId, mpPreapprovalId },
    )
    return { migrouPago: false }
  }

  await prisma.$transaction(async (tx) => {
    await tx.subscription.update({
      where: { id: subscriptionId },
      data: {
        status: SubscriptionStatus.ATIVA,
        mpPreapprovalId,
        mpStatus: "accredited",
        mpPaymentId: anteriorPaga.mpPaymentId,
        mpCardLastFour: anteriorPaga.mpCardLastFour,
        mpCardBrand: mpCardBrand ?? anteriorPaga.mpCardBrand,
        proximaCobranca:
          proximaCobranca ?? anteriorPaga.proximaCobranca ?? undefined,
        renovaEm: renovaEm ?? anteriorPaga.renovaEm ?? undefined,
        metodoPagamento: MetodoPagamento.CARTAO,
      },
    })

    await tx.subscription.updateMany({
      where: {
        accountId,
        status: SubscriptionStatus.ATIVA,
        id: { not: subscriptionId },
      },
      data: {
        status: SubscriptionStatus.CANCELADA,
        canceladaEm: new Date(),
        // Preserva accredited na linha anterior (histórico).
      },
    })

    await tx.account.update({
      where: { id: accountId },
      data: { status: AccountStatus.ATIVO },
    })
  })

  console.log(
    "[checkout] Troca de plano migrada (accredited anterior preservado)",
    { accountId, subscriptionId, mpPreapprovalId },
  )
  return { migrouPago: true }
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
  if (!podeAcessarCheckout(resolvido.estado.estado)) {
    return NextResponse.json(
      {
        error: mensagemCheckoutBloqueado(resolvido.estado.estado),
        code: "CHECKOUT_BLOQUEADO",
        estado: resolvido.estado.estado,
      },
      { status: 403 },
    )
  }

  const { formData, preferenceId, planId, cupom, codigoAfiliado } = await request.json()
  const cardTokenId = formData?.token as string | undefined
  // Card Brick embute o CVV no token — NÃO envia security_code solto.
  const formKeys =
    formData && typeof formData === "object"
      ? Object.keys(formData as Record<string, unknown>)
      : []
  console.log("[checkout] formData do Brick", {
    keys: formKeys,
    temToken: Boolean(cardTokenId),
    temSecurityCode: formKeys.some((k) =>
      /security_code|securityCode|cvv/i.test(k),
    ),
  })

  if (!cardTokenId) {
    return NextResponse.json(
      { status: "rejected", error: "Dados de pagamento incompletos." },
      { status: 400 },
    )
  }

  if (!planId) {
    return NextResponse.json(
      { status: "rejected", error: "Plano não informado." },
      { status: 400 },
    )
  }

  const [plano, account] = await Promise.all([
    buscarPlanoCheckout(planId, session.user.accountId),
    prisma.account.findUnique({
      where: { id: session.user.accountId },
      select: { email: true, nome: true, cpf: true, telefone: true, cep: true, logradouro: true, numero: true, createdAt: true, afiliadoIndicadorId: true },
    }),
  ])

  if (!plano) {
    return NextResponse.json({ error: "Plano não encontrado." }, { status: 404 })
  }

  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 })
  }

  // Calcular preço com cupom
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

  // Vincular afiliado se necessário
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

  // Reusar subscription PENDENTE existente (sem pagamento real vinculado) ou criar nova.
  let subscription = await prisma.subscription.findFirst({
    where: {
      accountId: session.user.accountId,
      planId: plano.id,
      status: SubscriptionStatus.PENDENTE,
      mpPreapprovalId: null,
      mpPaymentId: null,
    },
    include: { plan: true },
    orderBy: { criadaEm: "desc" },
  })

  // Fallback pós-troca Pix→cartão: mesma PENDENTE sem attempt Pix aberta.
  if (!subscription) {
    const candidata = await prisma.subscription.findFirst({
      where: {
        accountId: session.user.accountId,
        planId: plano.id,
        status: SubscriptionStatus.PENDENTE,
        mpPreapprovalId: null,
      },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
    })
    if (candidata) {
      const pixAberto = await prisma.paymentAttempt.findFirst({
        where: {
          subscriptionId: candidata.id,
          metodoPagamento: MetodoPagamento.PIX,
          status: PaymentAttemptStatus.PENDENTE,
        },
        select: { id: true },
      })
      if (!pixAberto) {
        subscription = candidata
      }
    }
  }

  if (!subscription) {
    subscription = await prisma.subscription.create({
      data: {
        accountId: session.user.accountId,
        planId: plano.id,
        precoPagoNoMomento: precoFinalArredondado,
        status: SubscriptionStatus.PENDENTE,
        metodoPagamento: MetodoPagamento.CARTAO,
        campanhaId:
          precoResolvido.origem === "campanha"
            ? (precoResolvido.campanhaId ?? null)
            : null,
        ...(preferenceId ? { mpPreferenceId: preferenceId } : {}),
      },
      include: { plan: true },
    })
  } else {
    // Atualizar preço/metodo; limpa ponteiro Pix legado se já abandonado.
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        precoPagoNoMomento: precoFinalArredondado,
        metodoPagamento: MetodoPagamento.CARTAO,
        mpPaymentId: null,
        campanhaId:
          precoResolvido.origem === "campanha"
            ? (precoResolvido.campanhaId ?? null)
            : null,
        ...(preferenceId ? { mpPreferenceId: preferenceId } : {}),
      },
    })
    subscription.precoPagoNoMomento = precoFinalArredondado as unknown as typeof subscription.precoPagoNoMomento
  }

  // Método já é CARTAO (definido na criação/reuso acima).

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://poeira.tech"

  // Plano (pendente) + pacotes ativos — valor total da próxima cobrança.
  const { precoPacotes } = await valorMensalConta(session.user.accountId)
  const valor =
    Math.round((Number(subscription.precoPagoNoMomento) + precoPacotes) * 100) /
    100

  /** Claim adquirido neste request — encerrar em FALHOU se a cobrança rejeitar. */
  let claimIdDesteRequest: string | null = null

  try {
    await reconciliarClaimAberto(session.user.accountId)

    let claim = await anexarAoClaimAberto({
      accountId: session.user.accountId,
      tipo: FinancialProcessTipo.PREAPPROVAL,
      subscriptionId: subscription.id,
      mpPreferenceId: subscription.mpPreferenceId,
      mpPreapprovalId: subscription.mpPreapprovalId,
    })

    if (!claim) {
      // Mesmo fluxo do checkout (preference) ou claim dedicado de preapproval.
      const acq = await adquirirClaim({
        accountId: session.user.accountId,
        tipo: FinancialProcessTipo.PREAPPROVAL,
        operationKey: chaveOperacaoPreference(session.user.accountId),
        subscriptionId: subscription.id,
      })
      if (!acq.acquired) {
        // Fallback: processo de cartão fora do checkout de preference.
        const acqCard = await adquirirClaim({
          accountId: session.user.accountId,
          tipo: FinancialProcessTipo.PREAPPROVAL,
          operationKey: chaveOperacaoPreapproval(session.user.accountId),
          subscriptionId: subscription.id,
        })
        if (!acqCard.acquired) {
          throw new ProcessoFinanceiroAbertoError(
            acqCard.claim,
            acqCard.existing ?? acq.existing,
          )
        }
        claim = acqCard.claim
      } else {
        claim = acq.claim
      }
    }

    claimIdDesteRequest = claim.id

    // Bug 4: toda cobrança cartão cria/reusa PaymentAttempt (histórico + cancel).
    const { attempt: tentativaCartao } = await garantirTentativaCartaoAberta({
      subscriptionId: subscription.id,
      valor,
      mpPreapprovalId: subscription.mpPreapprovalId,
      mpStatus: subscription.mpStatus ?? "pending",
    })

    // Só reusa PreApproval vivo (authorized/pending e sem cobrança rejected).
    // PreApproval morto da tentativa anterior NÃO bloqueia nova cobrança.
    // Obrigatório: SEMPRE avaliar + logar antes de qualquer early-return.
    if (subscription.mpPreapprovalId) {
      const preapprovalIdExistente = subscription.mpPreapprovalId
      const accreditedComEstePa = await prisma.subscription.findFirst({
        where: {
          accountId: session.user.accountId,
          mpPreapprovalId: preapprovalIdExistente,
          mpStatus: "accredited",
        },
        select: { id: true },
      })
      const jaAcreditado = Boolean(accreditedComEstePa)
      const avaliacao = await avaliarPreapprovalParaReuso(
        preapprovalIdExistente,
        {
          mpStatus: subscription.mpStatus,
          mpPaymentId: subscription.mpPaymentId,
          subscriptionStatus: subscription.status,
          accountId: session.user.accountId,
          subscriptionId: subscription.id,
          jaAcreditado,
        },
      )
      console.log(
        avaliacao.vivo
          ? "[checkout] preapproval existente vivo"
          : "[checkout] preapproval existente morto",
        {
          subscriptionId: subscription.id,
          preapprovalId: preapprovalIdExistente,
          vivo: avaliacao.vivo,
          statusMp: avaliacao.statusMp,
          motivoMorte: avaliacao.motivoMorte ?? null,
          mpStatusLocal: subscription.mpStatus,
          subscriptionStatus: subscription.status,
        },
      )
      // vivo = authorized/pending com cobrança em voo (ou ainda sem invoice).
      // rejected / cancelled / finished → morto → cancelar PA e CREATE abaixo.
      if (avaliacao.vivo) {
        await prisma.subscription.update({
          where: { id: subscription.id },
          data: { metodoPagamento: MetodoPagamento.CARTAO },
        })
        await atualizarClaimIds(claim.id, {
          tipo: FinancialProcessTipo.PREAPPROVAL,
          mpPreapprovalId: preapprovalIdExistente,
        })
        await atualizarTentativaCartaoAposPreapproval({
          attemptId: tentativaCartao.id,
          mpPreapprovalId: preapprovalIdExistente,
          mpStatus: avaliacao.statusMp ?? "authorized",
        })
        // PreApproval authorized ≠ 1ª cobrança ok. Se o payment já veio
        // rejected/cc_rejected_*, não abre provisório (não virá webhook de accredited).
        if (!jaAcreditado) {
          const cobranca =
            await consultarCobrancaMaisRecenteDoPreapproval(
              preapprovalIdExistente,
            )
          if (cobranca.ok && cobranca.encontrada && cobranca.recusada) {
            const mpStatus = mpStatusRecusaCobranca(
              cobranca.paymentStatus,
              cobranca.statusDetail,
            )
            await recusarCobrancaCartaoLocal({
              accountId: session.user.accountId,
              subscriptionId: subscription.id,
              attemptId: tentativaCartao.id,
              mpStatus,
              mpPaymentId: cobranca.paymentId,
              mpPreapprovalId: preapprovalIdExistente,
              encerrarPrimeiraCobranca:
                subscription.status === SubscriptionStatus.PENDENTE,
            })
            await encerrarClaim(claim.id, FinancialProcessStatus.FALHOU, {
              subscriptionId: subscription.id,
              mpPreapprovalId: preapprovalIdExistente,
            })
            return NextResponse.json({
              status: "rejected",
              preapprovalId: preapprovalIdExistente,
              attemptId: tentativaCartao.id,
              error: mensagemRecusaMp(mpStatus),
            })
          }
          // Sem payment ainda, ou GET falhou: fail-open — MP pode demorar até ~1h.
          await abrirAcessoProvisorioCartao({
            accountId: session.user.accountId,
            subscriptionId: subscription.id,
            motivo: "checkout",
          })
        }
        console.log(
          jaAcreditado
            ? "[checkout] PreApproval vivo com accredited — pending (reconcile)"
            : "[checkout] PreApproval vivo sem accredited — cobrança em voo, pending",
          {
            subscriptionId: subscription.id,
            preapprovalId: preapprovalIdExistente,
            attemptId: tentativaCartao.id,
          },
        )
        return NextResponse.json({
          status: "pending",
          preapprovalId: preapprovalIdExistente,
          subscriptionId: subscription.id,
          attemptId: tentativaCartao.id,
          preapprovalStatus: avaliacao.statusMp,
          reconciled: true,
        })
      }
      await descartarPreapprovalMorto({
        subscriptionId: subscription.id,
        preapprovalId: preapprovalIdExistente,
        statusMp: avaliacao.statusMp,
        motivoMorte: avaliacao.motivoMorte,
      })
      await atualizarClaimIds(claim.id, {
        tipo: FinancialProcessTipo.PREAPPROVAL,
        mpPreapprovalId: null,
      })

      // Recusa/cancel terminal: encerra esta linha no histórico e NÃO
      // sobrescreve com um novo PreApproval na mesma Subscription.
      const morteTerminal =
        avaliacao.motivoMorte === "ultima_cobranca_rejected" ||
        avaliacao.motivoMorte === "subscription_cancelada" ||
        avaliacao.motivoMorte === "cancelled" ||
        avaliacao.motivoMorte === "canceled" ||
        avaliacao.motivoMorte === "finished" ||
        cobraRecusada(subscription.mpStatus) ||
        mpStatusRejeicaoDefinitiva(subscription.mpStatus)

      if (morteTerminal && subscription.status === SubscriptionStatus.PENDENTE) {
        const { encerrarTentativaAposFalha } = await import(
          "@/lib/acesso-provisorio-server"
        )
        await encerrarTentativaAposFalha({
          accountId: session.user.accountId,
          subscriptionId: subscription.id,
          mpStatus:
            subscription.mpStatus &&
            (cobraRecusada(subscription.mpStatus) ||
              mpStatusRejeicaoDefinitiva(subscription.mpStatus))
              ? subscription.mpStatus
              : (avaliacao.motivoMorte ?? "canceled"),
          mpPaymentId: subscription.mpPaymentId,
          mpPreapprovalId: preapprovalIdExistente,
        })
        await atualizarTentativaCartaoAposPreapproval({
          attemptId: tentativaCartao.id,
          mpPreapprovalId: preapprovalIdExistente,
          mpStatus: avaliacao.motivoMorte ?? "canceled",
          status: PaymentAttemptStatus.RECUSADO,
        })
        await encerrarClaim(claim.id, FinancialProcessStatus.FALHOU, {
          subscriptionId: subscription.id,
          mpPreapprovalId: preapprovalIdExistente,
        })
        return NextResponse.json({
          status: "rejected",
          preapprovalId: preapprovalIdExistente,
          attemptId: tentativaCartao.id,
          error:
            "A tentativa anterior foi encerrada. Inicie um novo pagamento para tentar de novo.",
        })
      }
    }

    const result = await criarAssinaturaRecorrente({
      accountId: session.user.accountId,
      subscriptionId: subscription.id,
      planoNome: subscription.plan.nome,
      valor,
      email: account.email,
      cardTokenId,
      baseUrl,
    })

    // Checkout NUNCA ativa conta/assinatura por PreApproval authorized.
    // Ativação exclusiva: webhook payment approved + accredited.
    // Troca de plano (UPDATE) só migra se já havia accredited anterior.
    let rejeitado = result.status === "rejected"
    let recusaPaymentId: string | null = null
    let recusaStatusDetail = result.statusDetail ?? null
    let recusaPaymentStatus = result.paymentStatus ?? null

    // PreApproval authorized pode nascer com a 1ª cobrança já cc_rejected_*.
    // GET /authorized_payments/search — se já recusou, não abre provisório.
    if (!rejeitado && result.preapprovalId) {
      const cobranca = await consultarCobrancaMaisRecenteDoPreapproval(
        result.preapprovalId,
      )
      if (cobranca.ok && cobranca.encontrada && cobranca.recusada) {
        rejeitado = true
        recusaPaymentId = cobranca.paymentId
        recusaStatusDetail = cobranca.statusDetail
        recusaPaymentStatus = cobranca.paymentStatus
      }
      // GET falhou ou ainda sem payment: fail-open (fluxo pending/provisório).
    }
    const updateData: {
      metodoPagamento: MetodoPagamento
      mpPreapprovalId?: string
      mpStatus?: string
      mpCardBrand?: string
      proximaCobranca?: Date
      renovaEm?: Date
      status?: SubscriptionStatus
      canceladaEm?: Date
    } = {
      metodoPagamento: MetodoPagamento.CARTAO,
    }

    if (result.preapprovalId) {
      updateData.mpPreapprovalId = result.preapprovalId
    }

    // Em recusa, prioriza status_detail/payment (cc_rejected_*) — nunca
    // sobrescrever com preapprovalStatus "authorized"/"pending".
    if (rejeitado) {
      updateData.mpStatus =
        recusaStatusDetail ??
        recusaPaymentStatus ??
        result.statusDetail ??
        result.paymentStatus ??
        result.preapprovalStatus ??
        "rejected"
    } else if (
      result.preapprovalStatus ||
      result.statusDetail ||
      result.paymentStatus
    ) {
      updateData.mpStatus =
        result.preapprovalStatus ?? result.statusDetail ?? result.paymentStatus
    }

    if (result.cardBrand) {
      updateData.mpCardBrand = result.cardBrand
    }

    if (result.nextPaymentDate) {
      updateData.proximaCobranca = new Date(result.nextPaymentDate)
      updateData.renovaEm = new Date(result.nextPaymentDate)
    }

    // Rejeição imediata: cancela PENDENTE (plano ATIVO anterior fica intacto).
    if (rejeitado && subscription.status === SubscriptionStatus.PENDENTE) {
      updateData.status = SubscriptionStatus.CANCELADA
      updateData.canceladaEm = new Date()
    }

    await prisma.subscription.update({
      where: { id: subscription.id },
      data: updateData,
    })

    await atualizarTentativaCartaoAposPreapproval({
      attemptId: tentativaCartao.id,
      mpPreapprovalId: result.preapprovalId ?? null,
      mpPaymentId: recusaPaymentId,
      mpStatus: updateData.mpStatus ?? null,
      mpStatusDetail: recusaStatusDetail ?? result.statusDetail ?? null,
      status: rejeitado
        ? PaymentAttemptStatus.RECUSADO
        : PaymentAttemptStatus.PENDENTE,
    })

    // Recusa da 1ª fatura já no MP: cancela o PreApproval pra não retentar.
    if (
      rejeitado &&
      recusaStatusDetail &&
      result.preapprovalId &&
      subscription.status === SubscriptionStatus.PENDENTE
    ) {
      try {
        await cancelarPreapprovalMp(result.preapprovalId)
      } catch (err) {
        console.error(
          "[checkout] cancelar PreApproval após recusa síncrona falhou",
          { preapprovalId: result.preapprovalId, err },
        )
      }
    }

    // PreApproval authorized → acesso provisório (franquia de tentativas / mês).
    const preapprovalAuthorized =
      !rejeitado &&
      (result.preapprovalStatus ?? "").toLowerCase() === "authorized"
    if (preapprovalAuthorized) {
      const aberto = await abrirAcessoProvisorioCartao({
        accountId: session.user.accountId,
        subscriptionId: subscription.id,
        motivo: "checkout",
      })
      console.log("[checkout] acesso provisório", {
        subscriptionId: subscription.id,
        abriu: aberto.abriu,
        ate: aberto.ate?.toISOString() ?? null,
      })
    }

    if (rejeitado && subscription.status === SubscriptionStatus.PENDENTE) {
      await congelarExtrasAlemDoPlanoBase(session.user.accountId)
    }
    if (result.preapprovalId) {
      await atualizarClaimIds(claim.id, {
        tipo: FinancialProcessTipo.PREAPPROVAL,
        mpPreapprovalId: result.preapprovalId,
        subscriptionId: subscription.id,
      })
    }

    let migrouPlanoPago = false
    if (
      !rejeitado &&
      result.reusouPreapproval &&
      result.preapprovalId &&
      subscription.status === SubscriptionStatus.PENDENTE
    ) {
      const { migrouPago } = await concluirTrocaDePlanoComPreapprovalExistente({
        accountId: session.user.accountId,
        subscriptionId: subscription.id,
        mpPreapprovalId: result.preapprovalId,
        mpStatus: result.preapprovalStatus,
        mpCardBrand: result.cardBrand ?? undefined,
        proximaCobranca: result.nextPaymentDate
          ? new Date(result.nextPaymentDate)
          : undefined,
        renovaEm: result.nextPaymentDate
          ? new Date(result.nextPaymentDate)
          : undefined,
      })
      migrouPlanoPago = migrouPago
      if (migrouPago) {
        await atualizarTentativaCartaoAposPreapproval({
          attemptId: tentativaCartao.id,
          mpPreapprovalId: result.preapprovalId,
          mpStatus: "accredited",
          status: PaymentAttemptStatus.ACREDITADO,
        })
        await encerrarClaim(claim.id, FinancialProcessStatus.CONCLUIDO, {
          mpPreapprovalId: result.preapprovalId,
          subscriptionId: subscription.id,
        })
      }
      // Sem accredited anterior: claim permanece aberto até payment webhook.
    } else if (rejeitado) {
      // Recusa síncrona: encerra claim AGORA — não esperar webhook.
      await encerrarClaim(claim.id, FinancialProcessStatus.FALHOU, {
        mpPreapprovalId: result.preapprovalId ?? null,
        subscriptionId: subscription.id,
      })
    }

    // Só "approved" na troca de plano já paga (accredited migrado).
    // Demais casos: pending até webhook payment accredited.
    // Nunca espelhar result.status "approved" de PreApproval authorized.
    const statusResposta = rejeitado
      ? "rejected"
      : migrouPlanoPago
        ? "approved"
        : "pending"

    console.log("[checkout] PreApproval resultado", {
      subscriptionId: subscription.id,
      status: statusResposta,
      statusInterno: result.status,
      preapprovalId: result.preapprovalId,
      mpCardId: result.mpCardId,
      preapprovalStatus: result.preapprovalStatus,
      reusouPreapproval: result.reusouPreapproval ?? false,
      migrouPlanoPago,
      attemptId: tentativaCartao.id,
    })

    if (rejeitado) {
      return NextResponse.json({
        status: "rejected",
        preapprovalId: result.preapprovalId,
        attemptId: tentativaCartao.id,
        error:
          mensagemRecusaMp(updateData.mpStatus) ||
          (result.error ??
          "Pagamento não aprovado."),
      })
    }

    return NextResponse.json({
      status: statusResposta,
      preapprovalId: result.preapprovalId,
      subscriptionId: subscription.id,
      attemptId: tentativaCartao.id,
      preapprovalStatus: result.preapprovalStatus ?? null,
      reusouPreapproval: result.reusouPreapproval ?? false,
    })
  } catch (error) {
    if (error instanceof ProcessoFinanceiroAbertoError) {
      const resolvido = await responderConflitoProcesso(
        session.user.accountId,
        error,
      )
      if (resolvido.kind === "conflito" && error.existing?.preapprovalId) {
        return NextResponse.json(
          {
            status: "pending",
            preapprovalId: error.existing.preapprovalId,
            ...resolvido.body,
          },
          { status: resolvido.status },
        )
      }
      return NextResponse.json(resolvido.body, { status: resolvido.status })
    }
    console.error("[checkout] Erro ao criar assinatura cartão:", {
      mensagem: mensagemErroMp(error),
      error,
    })

    // Erro MP/SDK apresentado como rejected: encerra claim na hora.
    // Sem isso o claim fica ABERTO e bloqueia troca de plano / nova tentativa.
    if (claimIdDesteRequest) {
      try {
        if (subscription.status === SubscriptionStatus.PENDENTE) {
          await prisma.subscription.updateMany({
            where: {
              id: subscription.id,
              status: SubscriptionStatus.PENDENTE,
            },
            data: {
              status: SubscriptionStatus.CANCELADA,
              canceladaEm: new Date(),
              mpStatus: "rejected",
            },
          })
        }
        await encerrarClaim(claimIdDesteRequest, FinancialProcessStatus.FALHOU, {
          subscriptionId: subscription.id,
        })
      } catch (encerrarErr) {
        console.error("[checkout] Falha ao encerrar claim após rejeição:", {
          claimId: claimIdDesteRequest,
          err: encerrarErr,
        })
      }
    }

    const mensagem = mensagemErroMp(error)
    return NextResponse.json({
      status: "rejected",
      error: mensagem?.trim()
        ? `Erro ao processar assinatura: ${mensagem}`
        : "Erro ao processar assinatura.",
    })
  }
}
