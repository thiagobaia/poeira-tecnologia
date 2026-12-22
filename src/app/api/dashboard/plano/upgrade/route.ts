import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import {
  MetodoPagamento,
  PaymentAttemptMotivo,
  PaymentAttemptStatus,
  SubscriptionStatus,
  type Prisma,
} from "@/generated/prisma/client"
import { abrirAcessoProvisorioCartao } from "@/lib/acesso-provisorio-franquia-server"
import { auth } from "@/lib/auth"
import { resolverEstadoContaCanonico } from "@/lib/estado-conta-canonico-server"
import {
  criarPagamentoDiferencaUpgradeCartao,
  mensagemErroMp,
  salvarCartaoCustomer,
} from "@/lib/mercadopago"
import {
  calcularDiferencaUpgradeProporcional,
  classificarMudancaPlano,
  podeMudarPlano,
} from "@/lib/mudanca-plano"
import { resolverPrecoVigente } from "@/lib/resolver-preco-vigente"
import {
  aplicarUpgradeAcreditado,
  reverterUpgradeRecusado,
} from "@/lib/mudanca-plano-server"
import { processarTentativaPix } from "@/lib/payment-attempt"
import { chaveIdempotenciaTentativa } from "@/lib/payment-attempt/rules"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

/**
 * Inicia upgrade para plano superior.
 * Body: {
 *   planId,
 *   metodo?: "CARTAO"|"PIX",
 *   formData?: { token, ... }  // Brick — diferença no cartão (Pix manual)
 *   forcarNovoPix?,
 *   deviceSessionId?
 * }
 *
 * CENÁRIO 1 — sub CARTAO + cartão salvo: sobe plano + PUT preapproval
 * CENÁRIO 2 — sub ≠ CARTAO + Brick: cobra diferença; sobe plano; método
 *             permanece Pix (não cria PreApproval)
 * CENÁRIO 3 — sub CARTAO + Pix: Pix da diferença → PUT PA (cartão preservado)
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const accountId = session.user.accountId
  const body = (await request.json().catch(() => ({}))) as {
    planId?: string
    metodo?: "CARTAO" | "PIX"
    forcarNovoPix?: boolean
    deviceSessionId?: string
    formData?: Record<string, unknown>
  }
  const planId = body.planId?.trim()
  if (!planId) {
    return NextResponse.json({ error: "Plano não informado." }, { status: 400 })
  }

  const resolvido = await resolverEstadoContaCanonico(accountId)
  if (!resolvido || !podeMudarPlano(resolvido.estado.estado)) {
    return NextResponse.json(
      { error: "Só é possível fazer upgrade com assinatura ativa." },
      { status: 403 },
    )
  }

  const [sub, planoNovo, account] = await Promise.all([
    prisma.subscription.findFirst({
      where: { accountId, status: SubscriptionStatus.ATIVA },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        planId: true,
        renovaEm: true,
        proximaCobranca: true,
        metodoPagamento: true,
        upgradeParaPlanoId: true,
        mpPreapprovalId: true,
        mpCardBrand: true,
        mpCardLastFour: true,
        plan: {
          select: {
            id: true,
            nome: true,
            preco: true,
            precoPromocional: true,
            precoPromocionalInicio: true,
            precoPromocionalFim: true,
          },
        },
      },
    }),
    prisma.plan.findUnique({
      where: { id: planId },
      select: {
        id: true,
        nome: true,
        preco: true,
        ativo: true,
        oculto: true,
      },
    }),
    prisma.account.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        email: true,
        nome: true,
        cpf: true,
        telefone: true,
        cep: true,
        logradouro: true,
        numero: true,
        createdAt: true,
        mpCustomerId: true,
        mpCardId: true,
      },
    }),
  ])

  if (!sub || !account) {
    return NextResponse.json(
      { error: "Assinatura ativa não encontrada." },
      { status: 400 },
    )
  }
  if (!planoNovo || !planoNovo.ativo || planoNovo.oculto) {
    return NextResponse.json(
      { error: "Plano não disponível." },
      { status: 404 },
    )
  }
  // Outro upgrade em voo (plano diferente) → bloqueia.
  if (sub.upgradeParaPlanoId && sub.upgradeParaPlanoId !== planoNovo.id) {
    return NextResponse.json(
      { error: "Há um upgrade em processamento. Aguarde a confirmação." },
      { status: 409 },
    )
  }
  const [vigenteAtualUp, vigenteNovoUp] = await Promise.all([
    resolverPrecoVigente("PLANO", sub.plan),
    resolverPrecoVigente("PLANO", planoNovo),
  ])

  if (
    classificarMudancaPlano(
      vigenteAtualUp.precoFinal,
      vigenteNovoUp.precoFinal,
    ) !== "upgrade"
  ) {
    return NextResponse.json(
      { error: "O plano escolhido não é um upgrade." },
      { status: 400 },
    )
  }

  // Respeita o método pedido pelo cliente (permite Pix→Cartão e Cartão→Pix).
  const metodo: MetodoPagamento =
    body.metodo === "PIX"
      ? MetodoPagamento.PIX
      : body.metodo === "CARTAO"
        ? MetodoPagamento.CARTAO
        : sub.metodoPagamento === MetodoPagamento.PIX ||
            sub.metodoPagamento === MetodoPagamento.BOLETO
          ? MetodoPagamento.PIX
          : MetodoPagamento.CARTAO

  const cardTokenId =
    typeof body.formData?.token === "string"
      ? body.formData.token.trim()
      : ""

  // CENÁRIO 1: cartão vigente + card_id — 1 clique, sem Brick.
  const cenario1CartaoSalvo =
    metodo === MetodoPagamento.CARTAO &&
    sub.metodoPagamento === MetodoPagamento.CARTAO &&
    Boolean(account.mpCustomerId?.trim() && account.mpCardId?.trim()) &&
    !cardTokenId

  // CENÁRIO 2: Pix manual paga diferença no cartão (Brick) — sem virar recorrente.
  const cenario2NovoCartao =
    metodo === MetodoPagamento.CARTAO &&
    sub.metodoPagamento !== MetodoPagamento.CARTAO

  // Mesmo upgrade já com cobrança de cartão PENDENTE: não cobra de novo.
  if (
    sub.upgradeParaPlanoId === planoNovo.id &&
    metodo === MetodoPagamento.CARTAO
  ) {
    const pendenteCartao = await prisma.paymentAttempt.findFirst({
      where: {
        subscriptionId: sub.id,
        metodoPagamento: MetodoPagamento.CARTAO,
        status: PaymentAttemptStatus.PENDENTE,
        mpPaymentId: { not: null },
      },
      orderBy: { criadaEm: "desc" },
      select: { id: true, mpPaymentId: true },
    })
    if (pendenteCartao) {
      return NextResponse.json({
        status: "pending",
        attemptId: pendenteCartao.id,
        subscriptionId: sub.id,
        paymentId: pendenteCartao.mpPaymentId,
        message:
          "Estamos confirmando o pagamento da diferença. Seu upgrade será concluído em breve.",
      })
    }
  }

  const vigenciaEm = sub.renovaEm ?? sub.proximaCobranca
  const diff = calcularDiferencaUpgradeProporcional({
    precoAtual: vigenteAtualUp.precoFinal,
    precoNovo: vigenteNovoUp.precoFinal,
    renovaEm: vigenciaEm,
  })

  // Upgrade gratuito (quase fim do ciclo): aplica na hora.
  if (diff.gratuito) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { upgradeParaPlanoId: planoNovo.id },
    })
    const { aplicou, planoNome } = await aplicarUpgradeAcreditado({
      accountId,
      subscriptionId: sub.id,
    })
    if (!aplicou) {
      await prisma.subscription.update({
        where: { id: sub.id },
        data: { upgradeParaPlanoId: null },
      })
      return NextResponse.json(
        { error: "Não foi possível aplicar o upgrade." },
        { status: 500 },
      )
    }
    return NextResponse.json({
      status: "approved",
      gratuito: true,
      planoNome: planoNome ?? planoNovo.nome,
      message: `Upgrade para ${planoNome ?? planoNovo.nome} concluído.`,
    })
  }

  await prisma.subscription.update({
    where: { id: sub.id },
    data: { upgradeParaPlanoId: planoNovo.id },
  })

  const dadosUpgradeJson = {
    planoAnteriorNome: sub.plan.nome,
    planoNovoNome: planoNovo.nome,
    planoAnteriorId: sub.plan.id,
    planoNovoId: planoNovo.id,
  } as Prisma.InputJsonValue

  if (metodo === MetodoPagamento.PIX) {
    try {
      const result = await processarTentativaPix({
        accountId,
        subscriptionId: sub.id,
        valor: diff.diferencaProporcional,
        planoNome: planoNovo.nome,
        account: {
          email: account.email,
          nome: account.nome,
          cpf: account.cpf,
          telefone: account.telefone,
          cep: account.cep,
          logradouro: account.logradouro,
          numero: account.numero,
          createdAt: account.createdAt,
        },
        formData: {
          payment_method_id: "pix",
        },
        deviceSessionId: body.deviceSessionId,
        forcarNovaAposExpiracao: body.forcarNovoPix === true,
        motivo: PaymentAttemptMotivo.UPGRADE,
        dadosEmJson: dadosUpgradeJson,
      })

      if (result.status === "approved") {
        const { aplicou, planoNome } = await aplicarUpgradeAcreditado({
          accountId,
          subscriptionId: sub.id,
          paymentId: result.paymentId,
        })
        return NextResponse.json({
          status: "approved",
          attemptId: result.attemptId,
          paymentId: result.paymentId,
          planoNome: planoNome ?? planoNovo.nome,
          message: aplicou
            ? `Upgrade para ${planoNome ?? planoNovo.nome} concluído.`
            : "Pagamento confirmado.",
        })
      }

      if (result.status === "rejected") {
        await reverterUpgradeRecusado({
          accountId,
          subscriptionId: sub.id,
          paymentId: result.paymentId,
          mpStatus: result.mpStatus ?? "rejected",
        })
        return NextResponse.json(
          {
            error: "Não foi possível gerar o Pix do upgrade. Tente novamente.",
            status: "rejected",
          },
          { status: 402 },
        )
      }

      return NextResponse.json({
        status: "pending",
        attemptId: result.attemptId,
        subscriptionId: sub.id,
        paymentId: result.paymentId,
        valor: diff.diferencaProporcional,
        pix: result.pix ?? null,
        message: "Pix gerado. Escaneie o QR Code para concluir o upgrade.",
      })
    } catch (err) {
      await reverterUpgradeRecusado({
        accountId,
        subscriptionId: sub.id,
        mpStatus: "error",
      })
      console.error("[upgrade] Pix falhou", err)
      return NextResponse.json(
        {
          error:
            mensagemErroMp(err)?.trim() ||
            "Não foi possível gerar o Pix. Tente novamente.",
        },
        { status: 502 },
      )
    }
  }

  // ── CENÁRIO 1 — cartão salvo: sobe plano agora, novo valor no próximo ciclo ──
  if (cenario1CartaoSalvo) {
    const attemptId = `pa_${crypto.randomUUID().replace(/-/g, "")}`
    await prisma.paymentAttempt.create({
      data: {
        id: attemptId,
        subscriptionId: sub.id,
        metodoPagamento: MetodoPagamento.CARTAO,
        mpIdempotencyKey: chaveIdempotenciaTentativa(attemptId),
        status: PaymentAttemptStatus.ACREDITADO,
        motivo: PaymentAttemptMotivo.UPGRADE,
        valor: 0,
        mpStatus: "ajuste_preapproval",
        mpStatusDetail: "upgrade_sem_cobranca_imediata",
        dadosEmJson: dadosUpgradeJson,
      },
    })

    try {
      const { aplicou, planoNome } = await aplicarUpgradeAcreditado({
        accountId,
        subscriptionId: sub.id,
      })
      if (!aplicou) {
        await reverterUpgradeRecusado({
          accountId,
          subscriptionId: sub.id,
          mpStatus: "error",
        })
        return NextResponse.json(
          { error: "Não foi possível aplicar o upgrade." },
          { status: 500 },
        )
      }

      const proxima =
        sub.renovaEm ?? sub.proximaCobranca ?? null

      return NextResponse.json({
        status: "approved",
        attemptId,
        planoNome: planoNome ?? planoNovo.nome,
        proximaCobranca: proxima?.toISOString() ?? null,
        message: proxima
          ? `Upgrade para ${planoNome ?? planoNovo.nome} concluído. O novo valor entra no próximo ciclo, em ${proxima.toLocaleDateString("pt-BR")}.`
          : `Upgrade para ${planoNome ?? planoNovo.nome} concluído. O novo valor entra no próximo ciclo.`,
      })
    } catch (err) {
      await reverterUpgradeRecusado({
        accountId,
        subscriptionId: sub.id,
        mpStatus: "error",
      })
      console.error("[upgrade] cenário 1 (preapproval) falhou", err)
      return NextResponse.json(
        {
          error:
            mensagemErroMp(err)?.trim() ||
            "Não foi possível atualizar a assinatura no Mercado Pago.",
        },
        { status: 502 },
      )
    }
  }

  // ── CENÁRIO 2 — Brick: diferença avulsa; plano sobe; método segue Pix ──
  if (cenario2NovoCartao) {
    if (!cardTokenId || !body.formData) {
      await prisma.subscription.update({
        where: { id: sub.id },
        data: { upgradeParaPlanoId: null },
      })
      return NextResponse.json(
        { error: "Dados do cartão incompletos." },
        { status: 400 },
      )
    }

    const attemptId = `pa_${crypto.randomUUID().replace(/-/g, "")}`
    const idempotencyKey = chaveIdempotenciaTentativa(attemptId)
    await prisma.paymentAttempt.create({
      data: {
        id: attemptId,
        subscriptionId: sub.id,
        metodoPagamento: MetodoPagamento.CARTAO,
        mpIdempotencyKey: idempotencyKey,
        status: PaymentAttemptStatus.PENDENTE,
        motivo: PaymentAttemptMotivo.UPGRADE,
        valor: diff.diferencaProporcional,
        dadosEmJson: dadosUpgradeJson,
      },
    })

    const contaMp = {
      email: account.email,
      nome: account.nome,
      cpf: account.cpf,
      telefone: account.telefone,
      cep: account.cep,
      logradouro: account.logradouro,
      numero: account.numero,
      createdAt: account.createdAt,
    }

    try {
      const cobrança = await criarPagamentoDiferencaUpgradeCartao({
        accountId,
        subscriptionId: sub.id,
        valor: diff.diferencaProporcional,
        planoNome: planoNovo.nome,
        conta: contaMp,
        formData: body.formData,
        deviceSessionId: body.deviceSessionId,
        idempotencyKey,
      })

      if (cobrança.paymentId) {
        await prisma.paymentAttempt.update({
          where: { id: attemptId },
          data: {
            mpPaymentId: cobrança.paymentId,
            mpStatus: cobrança.mpStatus,
            mpStatusDetail: cobrança.statusDetail,
            status:
              cobrança.status === "approved"
                ? PaymentAttemptStatus.ACREDITADO
                : cobrança.status === "rejected"
                  ? PaymentAttemptStatus.RECUSADO
                  : PaymentAttemptStatus.PENDENTE,
          },
        })
      }

      if (cobrança.status === "rejected") {
        await reverterUpgradeRecusado({
          accountId,
          subscriptionId: sub.id,
          paymentId: cobrança.paymentId,
          mpStatus: cobrança.statusDetail ?? "rejected",
        })
        return NextResponse.json(
          {
            error:
              "O pagamento da diferença foi recusado. Seu plano atual não foi alterado.",
            status: "rejected",
            statusDetail: cobrança.statusDetail,
            attemptId,
          },
          { status: 402 },
        )
      }

      // Best-effort: persistir cartão para recorrência (token pode estar consumido).
      if (cobrança.status === "approved") {
        try {
          const saved = await salvarCartaoCustomer({
            accountId,
            cardTokenId,
            mpCustomerId: account.mpCustomerId,
          })
          await prisma.$transaction([
            prisma.account.update({
              where: { id: accountId },
              data: {
                mpCustomerId: saved.customerId,
                mpCardId: saved.cardId,
              },
            }),
            prisma.subscription.update({
              where: { id: sub.id },
              data: {
                mpCardBrand: saved.cardBrand,
                mpCardLastFour: saved.cardLastFour,
              },
            }),
          ])
        } catch (err) {
          console.warn(
            "[upgrade] cartão pós-pagamento não salvo (token consumido?)",
            { mensagem: mensagemErroMp(err) },
          )
        }
      }

      await abrirAcessoProvisorioCartao({
        accountId,
        subscriptionId: sub.id,
        motivo: "upgrade",
      })

      if (cobrança.status === "approved") {
        const { aplicou, planoNome } = await aplicarUpgradeAcreditado({
          accountId,
          subscriptionId: sub.id,
          paymentId: cobrança.paymentId,
        })
        return NextResponse.json({
          status: "approved",
          attemptId,
          paymentId: cobrança.paymentId,
          planoNome: planoNome ?? planoNovo.nome,
          message: aplicou
            ? `Upgrade para ${planoNome ?? planoNovo.nome} concluído.`
            : "Pagamento confirmado.",
        })
      }

      return NextResponse.json({
        status: "pending",
        attemptId,
        paymentId: cobrança.paymentId,
        subscriptionId: sub.id,
        valor: diff.diferencaProporcional,
        message:
          "Estamos confirmando o pagamento da diferença. Seu upgrade será concluído em breve.",
      })
    } catch (err) {
      await prisma.paymentAttempt.update({
        where: { id: attemptId },
        data: {
          status: PaymentAttemptStatus.RECUSADO,
          mpStatus: "error",
          mpStatusDetail: mensagemErroMp(err) ?? "error",
        },
      })
      await reverterUpgradeRecusado({
        accountId,
        subscriptionId: sub.id,
        mpStatus: "error",
      })
      console.error("[upgrade] cartão (cenário 2) falhou", err)
      return NextResponse.json(
        {
          error:
            mensagemErroMp(err)?.trim() ||
            "Não foi possível cobrar a diferença. Tente novamente.",
          attemptId,
        },
        { status: 502 },
      )
    }
  }

  // Cartão sem cenário válido (sem Brick e sem cartão salvo).
  await prisma.subscription.update({
    where: { id: sub.id },
    data: { upgradeParaPlanoId: null },
  })
  return NextResponse.json(
    {
      error: "Atualize seu cartão em Meu Plano antes de fazer o upgrade.",
    },
    { status: 400 },
  )
}
