/**
 * Ciclo de vida de PaymentAttempt (Pix + cartão PreApproval).
 *
 * - Chave de idempotência persistida ANTES do create no MP.
 * - Retry de rede: mesma tentativa, mesma chave.
 * - Expiração Pix: marca terminal, preserva paymentId/chave, nova tentativa na
 *   mesma Subscription.
 * - Cartão (Bug 4): toda cobrança PreApproval cria PaymentAttempt PENDENTE;
 *   mpPreapprovalId vive em dadosEmJson (sem coluna nova).
 * - Nunca sobrescreve mpPaymentId de tentativa anterior.
 */

import {
  MetodoPagamento,
  PaymentAttemptMotivo,
  PaymentAttemptStatus,
  Prisma,
} from "@/generated/prisma/client"
import { ACESSO_PROVISORIO_MS } from "@/lib/acesso-provisorio"
import { payment } from "@/lib/mercadopago"
import {
  type ContaMpPayer,
  montarAdditionalInfo,
  montarPayerPagamento,
  mpDeviceRequestOptions,
} from "@/lib/mp-payer"
import { extrairPixQrDoPayment, type PixQrData } from "@/lib/mp-pix"
import {
  chaveIdempotenciaTentativa,
  deveCriarNovaTentativaAposExpiracao,
  deveReutilizarTentativaPix,
  mpIndicaPixExpiradoOuCancelado,
  tentativaExpiradaPorData,
} from "@/lib/payment-attempt/rules"
import { prisma } from "@/lib/prisma"

export type ResultadoTentativaPix = {
  attemptId: string
  subscriptionId: string
  paymentId?: string
  mpStatus?: string
  status: "pending" | "rejected" | "approved"
  reconciled: boolean
  novaTentativa: boolean
  pix?: PixQrData
}

function pixDeAttempt(row: {
  pixQrCode: string | null
  pixQrCodeBase64: string | null
  pixTicketUrl: string | null
  expiraEm: Date | null
}): PixQrData | null {
  const qrCode = row.pixQrCode?.trim() ?? ""
  const qrCodeBase64 = row.pixQrCodeBase64?.trim() ?? ""
  if (!qrCode && !qrCodeBase64) return null
  return {
    qrCode,
    qrCodeBase64,
    ...(row.pixTicketUrl ? { ticketUrl: row.pixTicketUrl } : {}),
    ...(row.expiraEm ? { expiresAt: row.expiraEm.toISOString() } : {}),
  }
}

async function marcarExpirada(attemptId: string) {
  await prisma.paymentAttempt.update({
    where: { id: attemptId },
    data: { status: PaymentAttemptStatus.EXPIRADO },
  })
}

/**
 * Garante uma tentativa Pix aberta (cria se preciso), sem chamar o MP.
 * Usa transação + índice parcial único para corrida de abas/cliques.
 */
export async function garantirTentativaPixAberta(opts: {
  subscriptionId: string
  valor: number
  forcarNovaAposExpiracao?: boolean
  motivo?: PaymentAttemptMotivo
  dadosEmJson?: Prisma.InputJsonValue
}): Promise<{
  attempt: {
    id: string
    mpPaymentId: string | null
    mpIdempotencyKey: string
    status: PaymentAttemptStatus
    expiraEm: Date | null
    pixQrCode: string | null
    pixQrCodeBase64: string | null
    pixTicketUrl: string | null
    mpStatus: string | null
  }
  novaTentativa: boolean
}> {
  const agora = new Date()

  return prisma.$transaction(async (tx) => {
    const aberta = await tx.paymentAttempt.findFirst({
      where: {
        subscriptionId: opts.subscriptionId,
        metodoPagamento: MetodoPagamento.PIX,
        status: PaymentAttemptStatus.PENDENTE,
      },
      orderBy: { criadaEm: "desc" },
    })

    if (aberta) {
      const expirada =
        tentativaExpiradaPorData(aberta.expiraEm, agora) ||
        (opts.forcarNovaAposExpiracao &&
          deveCriarNovaTentativaAposExpiracao({
            status: aberta.status,
            expiraEm: aberta.expiraEm,
            agora,
          }))

      if (
        !expirada &&
        deveReutilizarTentativaPix({
          status: aberta.status,
          expiraEm: aberta.expiraEm,
          mpPaymentId: aberta.mpPaymentId,
          agora,
        })
      ) {
        if (opts.motivo || opts.dadosEmJson !== undefined) {
          const atualizada = await tx.paymentAttempt.update({
            where: { id: aberta.id },
            data: {
              ...(opts.motivo ? { motivo: opts.motivo } : {}),
              ...(opts.dadosEmJson !== undefined
                ? { dadosEmJson: opts.dadosEmJson }
                : {}),
            },
          })
          return { attempt: atualizada, novaTentativa: false }
        }
        return { attempt: aberta, novaTentativa: false }
      }

      if (!expirada && !aberta.mpPaymentId) {
        // Tentativa criada mas create MP ainda não gravou payment — reutilizar.
        if (opts.motivo || opts.dadosEmJson !== undefined) {
          const atualizada = await tx.paymentAttempt.update({
            where: { id: aberta.id },
            data: {
              ...(opts.motivo ? { motivo: opts.motivo } : {}),
              ...(opts.dadosEmJson !== undefined
                ? { dadosEmJson: opts.dadosEmJson }
                : {}),
            },
          })
          return { attempt: atualizada, novaTentativa: false }
        }
        return { attempt: aberta, novaTentativa: false }
      }

      if (expirada) {
        await tx.paymentAttempt.update({
          where: { id: aberta.id },
          data: { status: PaymentAttemptStatus.EXPIRADO },
        })
      } else if (aberta.mpPaymentId) {
        // Ainda válida sem precisar recriar
        if (opts.motivo || opts.dadosEmJson !== undefined) {
          const atualizada = await tx.paymentAttempt.update({
            where: { id: aberta.id },
            data: {
              ...(opts.motivo ? { motivo: opts.motivo } : {}),
              ...(opts.dadosEmJson !== undefined
                ? { dadosEmJson: opts.dadosEmJson }
                : {}),
            },
          })
          return { attempt: atualizada, novaTentativa: false }
        }
        return { attempt: aberta, novaTentativa: false }
      }
    }

    // Cria id + chave persistidos ANTES de qualquer HTTP ao MP.
    const id = `pa_${crypto.randomUUID().replace(/-/g, "")}`
    const chave = chaveIdempotenciaTentativa(id)

    try {
      const criada = await tx.paymentAttempt.create({
        data: {
          id,
          subscriptionId: opts.subscriptionId,
          metodoPagamento: MetodoPagamento.PIX,
          mpIdempotencyKey: chave,
          status: PaymentAttemptStatus.PENDENTE,
          valor: opts.valor,
          ...(opts.motivo ? { motivo: opts.motivo } : {}),
          ...(opts.dadosEmJson !== undefined
            ? { dadosEmJson: opts.dadosEmJson }
            : {}),
        },
      })
      return { attempt: criada, novaTentativa: true }
    } catch (err) {
      // Corrida: outra aba ganhou o índice parcial → releitura.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        const existente = await tx.paymentAttempt.findFirst({
          where: {
            subscriptionId: opts.subscriptionId,
            metodoPagamento: MetodoPagamento.PIX,
            status: PaymentAttemptStatus.PENDENTE,
          },
          orderBy: { criadaEm: "desc" },
        })
        if (existente) {
          if (opts.motivo || opts.dadosEmJson !== undefined) {
            const atualizada = await tx.paymentAttempt.update({
              where: { id: existente.id },
              data: {
                ...(opts.motivo ? { motivo: opts.motivo } : {}),
                ...(opts.dadosEmJson !== undefined
                  ? { dadosEmJson: opts.dadosEmJson }
                  : {}),
              },
            })
            return { attempt: atualizada, novaTentativa: false }
          }
          return { attempt: existente, novaTentativa: false }
        }
      }
      throw err
    }
  })
}

async function sincronizarLegadoSubscription(opts: {
  subscriptionId: string
  mpPaymentId: string
  mpStatus?: string | null
  mpIdempotencyKey: string
}) {
  // Ponteiro legado = tentativa vigente (não apaga histórico em PaymentAttempt).
  const sub = await prisma.subscription.findUnique({
    where: { id: opts.subscriptionId },
    select: { mpIdempotencyKey: true },
  })
  await prisma.subscription.update({
    where: { id: opts.subscriptionId },
    data: {
      mpPaymentId: opts.mpPaymentId,
      mpStatus: opts.mpStatus ?? undefined,
      metodoPagamento: MetodoPagamento.PIX,
      // Só preenche chave legada se ainda vazia (não sobrescreve a 1ª).
      ...(sub?.mpIdempotencyKey
        ? {}
        : { mpIdempotencyKey: opts.mpIdempotencyKey }),
    },
  })
}

/**
 * Gera ou recupera Pix para a subscription (mesma subscription sempre).
 */
export async function processarTentativaPix(opts: {
  accountId: string
  subscriptionId: string
  valor: number
  planoNome: string
  account: ContaMpPayer
  formData: Record<string, unknown>
  deviceSessionId?: string
  /** true quando o usuário pediu "Gerar novo Pix" após expiração na UI. */
  forcarNovaAposExpiracao?: boolean
  motivo?: PaymentAttemptMotivo
  dadosEmJson?: Prisma.InputJsonValue
}): Promise<ResultadoTentativaPix> {
  const { attempt, novaTentativa } = await garantirTentativaPixAberta({
    subscriptionId: opts.subscriptionId,
    valor: opts.valor,
    forcarNovaAposExpiracao: opts.forcarNovaAposExpiracao,
    motivo: opts.motivo,
    dadosEmJson: opts.dadosEmJson,
  })

  // Já tem Payment → GET (reconciliar), nunca create de novo.
  if (attempt.mpPaymentId) {
    try {
      const data = await payment.get({ id: attempt.mpPaymentId })
      const status = (data.status ?? "").toLowerCase()
      const detail = (data.status_detail ?? "").toLowerCase()
      const pix = extrairPixQrDoPayment(data)

      if (mpIndicaPixExpiradoOuCancelado({ status, statusDetail: detail })) {
        await marcarExpirada(attempt.id)
        // Nova tentativa na mesma subscription.
        return processarTentativaPix({
          ...opts,
          forcarNovaAposExpiracao: true,
        })
      }

      if (tentativaExpiradaPorData(pix?.expiresAt ?? attempt.expiraEm)) {
        await prisma.paymentAttempt.update({
          where: { id: attempt.id },
          data: {
            status: PaymentAttemptStatus.EXPIRADO,
            expiraEm: pix?.expiresAt ? new Date(pix.expiresAt) : attempt.expiraEm,
            mpStatus: status || attempt.mpStatus,
            mpStatusDetail: detail || undefined,
          },
        })
        return processarTentativaPix({
          ...opts,
          forcarNovaAposExpiracao: true,
        })
      }

      const rejeitado = status === "rejected"
      if (rejeitado) {
        await prisma.paymentAttempt.update({
          where: { id: attempt.id },
          data: {
            status: PaymentAttemptStatus.RECUSADO,
            mpStatus: status,
            mpStatusDetail: detail || undefined,
          },
        })
        return {
          attemptId: attempt.id,
          subscriptionId: opts.subscriptionId,
          paymentId: attempt.mpPaymentId,
          mpStatus: status,
          status: "rejected",
          reconciled: true,
          novaTentativa: false,
        }
      }

      // Atualiza QR/expiração se o GET trouxe dados mais frescos.
      if (pix) {
        await prisma.paymentAttempt.update({
          where: { id: attempt.id },
          data: {
            mpStatus: status || undefined,
            mpStatusDetail: detail || undefined,
            expiraEm: pix.expiresAt ? new Date(pix.expiresAt) : undefined,
            pixQrCode: pix.qrCode || undefined,
            pixQrCodeBase64: pix.qrCodeBase64 || undefined,
            pixTicketUrl: pix.ticketUrl || undefined,
          },
        })
      }

      const pixOut = pix ?? pixDeAttempt(attempt)
      return {
        attemptId: attempt.id,
        subscriptionId: opts.subscriptionId,
        paymentId: attempt.mpPaymentId,
        mpStatus: status || attempt.mpStatus || undefined,
        status:
          status === "approved" && detail === "accredited"
            ? "approved"
            : "pending",
        reconciled: true,
        novaTentativa: false,
        ...(pixOut ? { pix: pixOut } : {}),
      }
    } catch (err) {
      console.error("[payment-attempt] Falha ao reconciliar Payment", {
        attemptId: attempt.id,
        mpPaymentId: attempt.mpPaymentId,
        err,
      })
      // Timeout após create: devolve dados locais se existirem.
      const local = pixDeAttempt(attempt)
      if (local) {
        return {
          attemptId: attempt.id,
          subscriptionId: opts.subscriptionId,
          paymentId: attempt.mpPaymentId ?? undefined,
          mpStatus: attempt.mpStatus ?? undefined,
          status: "pending",
          reconciled: true,
          novaTentativa: false,
          pix: local,
        }
      }
      throw err
    }
  }

  // Sem payment ainda — create no MP com chave JÁ persistida.
  const idempotencyKey = attempt.mpIdempotencyKey
  const title = `Poeira Tecnologia — Plano ${opts.planoNome}`
  const description = `Assinatura mensal Poeira Tecnologia — plano ${opts.planoNome}`
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://poeira.tech"

  const brickIdentification =
    opts.formData?.payer && typeof opts.formData.payer === "object"
      ? (
          opts.formData.payer as {
            identification?: { type?: string; number?: string }
          }
        ).identification
      : undefined
  const payerBase = montarPayerPagamento(opts.account)
  const payer = {
    ...payerBase,
    ...(brickIdentification?.type && brickIdentification?.number
      ? { identification: brickIdentification }
      : {}),
  }
  const deviceOpts = mpDeviceRequestOptions(opts.deviceSessionId) ?? {}

  const result = await payment.create({
    body: {
      ...opts.formData,
      transaction_amount: opts.valor,
      description: title,
      installments: (opts.formData.installments as number | undefined) ?? 1,
      payer,
      additional_info: montarAdditionalInfo(opts.account, [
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
      idempotencyKey,
    },
  })

  const rejeitado =
    result.status === "rejected" || result.status === "cancelled"
  const pix = extrairPixQrDoPayment(result)
  const paymentId = result.id != null ? String(result.id) : null

  await prisma.paymentAttempt.update({
    where: { id: attempt.id },
    data: {
      ...(paymentId ? { mpPaymentId: paymentId } : {}),
      mpStatus: result.status ?? undefined,
      mpStatusDetail: result.status_detail ?? undefined,
      status: rejeitado
        ? PaymentAttemptStatus.RECUSADO
        : PaymentAttemptStatus.PENDENTE,
      expiraEm: pix?.expiresAt ? new Date(pix.expiresAt) : undefined,
      pixQrCode: pix?.qrCode || undefined,
      pixQrCodeBase64: pix?.qrCodeBase64 || undefined,
      pixTicketUrl: pix?.ticketUrl || undefined,
    },
  })

  // Pacote avulso: NÃO sobrescreve mpPaymentId/mpStatus/método da assinatura.
  // Senão um Pix pending apaga a prova accredited do plano e a vitrine bloqueia.
  if (paymentId && opts.motivo !== PaymentAttemptMotivo.PACOTE) {
    await sincronizarLegadoSubscription({
      subscriptionId: opts.subscriptionId,
      mpPaymentId: paymentId,
      mpStatus: result.status ?? null,
      mpIdempotencyKey: idempotencyKey,
    })
  }

  return {
    attemptId: attempt.id,
    subscriptionId: opts.subscriptionId,
    paymentId: paymentId ?? undefined,
    mpStatus: result.status ?? undefined,
    status: rejeitado ? "rejected" : "pending",
    reconciled: false,
    novaTentativa,
    ...(pix ? { pix } : {}),
  }
}

/** Localiza tentativa pelo paymentId do MP (webhook). */
export async function encontrarTentativaPorMpPaymentId(mpPaymentId: string) {
  return prisma.paymentAttempt.findFirst({
    where: { mpPaymentId },
    orderBy: { criadaEm: "desc" },
  })
}

export async function atualizarTentativaAposWebhook(opts: {
  mpPaymentId: string
  status: PaymentAttemptStatus
  mpStatus?: string | null
  mpStatusDetail?: string | null
}) {
  const attempt = await encontrarTentativaPorMpPaymentId(opts.mpPaymentId)
  if (!attempt) return null
  return prisma.paymentAttempt.update({
    where: { id: attempt.id },
    data: {
      status: opts.status,
      mpStatus: opts.mpStatus ?? undefined,
      mpStatusDetail: opts.mpStatusDetail ?? undefined,
    },
  })
}

export async function buscarTentativaPixAberta(subscriptionId: string) {
  return prisma.paymentAttempt.findFirst({
    where: {
      subscriptionId,
      metodoPagamento: MetodoPagamento.PIX,
      status: PaymentAttemptStatus.PENDENTE,
    },
    orderBy: { criadaEm: "desc" },
  })
}

type DadosCartaoJson = {
  mpPreapprovalId?: string | null
  [key: string]: unknown
}

function mergeDadosCartao(
  atual: Prisma.JsonValue | null | undefined,
  patch: DadosCartaoJson,
): Prisma.InputJsonValue {
  const base =
    atual && typeof atual === "object" && !Array.isArray(atual)
      ? { ...(atual as Record<string, unknown>) }
      : {}
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue
    base[k] = v
  }
  return base as Prisma.InputJsonValue
}

/**
 * Garante PaymentAttempt CARTAO PENDENTE para a subscription (Bug 4).
 * Reusa a mais recente PENDENTE CARTAO; cria nova se não houver.
 * Idempotency key persistida ANTES de chamar o MP.
 */
export async function garantirTentativaCartaoAberta(opts: {
  subscriptionId: string
  valor: number
  motivo?: PaymentAttemptMotivo
  mpPreapprovalId?: string | null
  mpStatus?: string | null
  dadosEmJson?: Prisma.InputJsonValue
}): Promise<{
  attempt: {
    id: string
    mpPaymentId: string | null
    mpIdempotencyKey: string
    status: PaymentAttemptStatus
    mpStatus: string | null
  }
  novaTentativa: boolean
}> {
  const aberta = await prisma.paymentAttempt.findFirst({
    where: {
      subscriptionId: opts.subscriptionId,
      metodoPagamento: MetodoPagamento.CARTAO,
      status: PaymentAttemptStatus.PENDENTE,
    },
    orderBy: { criadaEm: "desc" },
    select: {
      id: true,
      mpPaymentId: true,
      mpIdempotencyKey: true,
      status: true,
      mpStatus: true,
      dadosEmJson: true,
      expiraEm: true,
    },
  })

  const dadosPatch: DadosCartaoJson = {
    ...(opts.dadosEmJson &&
    typeof opts.dadosEmJson === "object" &&
    !Array.isArray(opts.dadosEmJson)
      ? (opts.dadosEmJson as DadosCartaoJson)
      : {}),
  }
  if (opts.mpPreapprovalId !== undefined) {
    dadosPatch.mpPreapprovalId = opts.mpPreapprovalId
  }

  if (aberta) {
    const atualizada = await prisma.paymentAttempt.update({
      where: { id: aberta.id },
      data: {
        valor: opts.valor,
        ...(opts.mpStatus ? { mpStatus: opts.mpStatus } : {}),
        // Tentativa antiga sem prazo: aplica 2h (mesmo teto do provisório).
        ...(!aberta.expiraEm
          ? { expiraEm: new Date(Date.now() + ACESSO_PROVISORIO_MS) }
          : {}),
        ...(Object.keys(dadosPatch).length > 0
          ? { dadosEmJson: mergeDadosCartao(aberta.dadosEmJson, dadosPatch) }
          : {}),
      },
      select: {
        id: true,
        mpPaymentId: true,
        mpIdempotencyKey: true,
        status: true,
        mpStatus: true,
      },
    })
    return { attempt: atualizada, novaTentativa: false }
  }

  const attemptId = `pa_${crypto.randomUUID().replace(/-/g, "")}`
  const criada = await prisma.paymentAttempt.create({
    data: {
      id: attemptId,
      subscriptionId: opts.subscriptionId,
      metodoPagamento: MetodoPagamento.CARTAO,
      mpIdempotencyKey: chaveIdempotenciaTentativa(attemptId),
      status: PaymentAttemptStatus.PENDENTE,
      motivo: opts.motivo ?? PaymentAttemptMotivo.ASSINATURA,
      valor: opts.valor,
      mpStatus: opts.mpStatus ?? "pending",
      // Safety net: cartão sem webhook de payment não pode ficar PENDENTE pra sempre.
      expiraEm: new Date(Date.now() + ACESSO_PROVISORIO_MS),
      ...(Object.keys(dadosPatch).length > 0
        ? { dadosEmJson: dadosPatch as Prisma.InputJsonValue }
        : {}),
    },
    select: {
      id: true,
      mpPaymentId: true,
      mpIdempotencyKey: true,
      status: true,
      mpStatus: true,
    },
  })
  return { attempt: criada, novaTentativa: true }
}

/** Marca tentativa cartão PENDENTE desta subscription como RECUSADO. */
export async function marcarTentativaCartaoRecusada(opts: {
  subscriptionId: string
  attemptId?: string
  mpPreapprovalId?: string | null
  mpPaymentId?: string | null
  mpStatus: string
  mpStatusDetail?: string | null
}) {
  const attemptId =
    opts.attemptId ??
    (
      await prisma.paymentAttempt.findFirst({
        where: {
          subscriptionId: opts.subscriptionId,
          metodoPagamento: MetodoPagamento.CARTAO,
          status: PaymentAttemptStatus.PENDENTE,
        },
        orderBy: { criadaEm: "desc" },
        select: { id: true },
      })
    )?.id
  if (!attemptId) return null
  return atualizarTentativaCartaoAposPreapproval({
    attemptId,
    mpPreapprovalId: opts.mpPreapprovalId,
    mpPaymentId: opts.mpPaymentId,
    mpStatus: opts.mpStatus,
    mpStatusDetail: opts.mpStatusDetail ?? opts.mpStatus,
    status: PaymentAttemptStatus.RECUSADO,
  })
}

export async function marcarTentativaCartaoExpirada(opts: {
  subscriptionId: string
  attemptId?: string
  mpStatus?: string | null
}) {
  const attemptId =
    opts.attemptId ??
    (
      await prisma.paymentAttempt.findFirst({
        where: {
          subscriptionId: opts.subscriptionId,
          metodoPagamento: MetodoPagamento.CARTAO,
          status: PaymentAttemptStatus.PENDENTE,
        },
        orderBy: { criadaEm: "desc" },
        select: { id: true },
      })
    )?.id
  if (!attemptId) return null
  return prisma.paymentAttempt.update({
    where: { id: attemptId },
    data: {
      status: PaymentAttemptStatus.EXPIRADO,
      ...(opts.mpStatus ? { mpStatus: opts.mpStatus } : {}),
    },
  })
}

/** Atualiza tentativa cartão após create PreApproval / recusa síncrona. */
export async function atualizarTentativaCartaoAposPreapproval(opts: {
  attemptId: string
  mpPreapprovalId?: string | null
  mpStatus?: string | null
  mpStatusDetail?: string | null
  status?: PaymentAttemptStatus
  mpPaymentId?: string | null
}) {
  const atual = await prisma.paymentAttempt.findUnique({
    where: { id: opts.attemptId },
    select: { dadosEmJson: true },
  })
  if (!atual) return null
  return prisma.paymentAttempt.update({
    where: { id: opts.attemptId },
    data: {
      ...(opts.mpStatus != null ? { mpStatus: opts.mpStatus } : {}),
      ...(opts.mpStatusDetail != null
        ? { mpStatusDetail: opts.mpStatusDetail }
        : {}),
      ...(opts.status ? { status: opts.status } : {}),
      ...(opts.mpPaymentId != null ? { mpPaymentId: opts.mpPaymentId } : {}),
      ...(opts.mpPreapprovalId !== undefined
        ? {
            dadosEmJson: mergeDadosCartao(atual.dadosEmJson, {
              mpPreapprovalId: opts.mpPreapprovalId,
            }),
          }
        : {}),
    },
  })
}

/**
 * Garante attempt ACREDITADO para paymentId (webhook/reconcile).
 * Cria se não existir — cartão PreApproval legado sem PaymentAttempt (Bug 4).
 */
export async function garantirTentativaCartaoAcreditada(opts: {
  subscriptionId: string
  paymentId: string
  valor?: number
  statusDetail?: string | null
  mpPreapprovalId?: string | null
  motivo?: PaymentAttemptMotivo
}) {
  const porPayment = await atualizarTentativaAposWebhook({
    mpPaymentId: opts.paymentId,
    status: PaymentAttemptStatus.ACREDITADO,
    mpStatus: "accredited",
    mpStatusDetail: opts.statusDetail ?? "accredited",
  })
  if (porPayment) {
    if (opts.mpPreapprovalId) {
      await atualizarTentativaCartaoAposPreapproval({
        attemptId: porPayment.id,
        mpPreapprovalId: opts.mpPreapprovalId,
      })
    }
    return porPayment
  }

  const pendente = await prisma.paymentAttempt.findFirst({
    where: {
      subscriptionId: opts.subscriptionId,
      metodoPagamento: MetodoPagamento.CARTAO,
      status: PaymentAttemptStatus.PENDENTE,
    },
    orderBy: { criadaEm: "desc" },
    select: { id: true, dadosEmJson: true },
  })
  if (pendente) {
    return prisma.paymentAttempt.update({
      where: { id: pendente.id },
      data: {
        mpPaymentId: opts.paymentId,
        status: PaymentAttemptStatus.ACREDITADO,
        mpStatus: "accredited",
        mpStatusDetail: opts.statusDetail ?? "accredited",
        ...(opts.mpPreapprovalId
          ? {
              dadosEmJson: mergeDadosCartao(pendente.dadosEmJson, {
                mpPreapprovalId: opts.mpPreapprovalId,
              }),
            }
          : {}),
      },
    })
  }

  const attemptId = `pa_${crypto.randomUUID().replace(/-/g, "")}`
  return prisma.paymentAttempt.create({
    data: {
      id: attemptId,
      subscriptionId: opts.subscriptionId,
      metodoPagamento: MetodoPagamento.CARTAO,
      mpIdempotencyKey: chaveIdempotenciaTentativa(attemptId),
      mpPaymentId: opts.paymentId,
      status: PaymentAttemptStatus.ACREDITADO,
      motivo: opts.motivo ?? PaymentAttemptMotivo.ASSINATURA,
      valor: opts.valor ?? 0,
      mpStatus: "accredited",
      mpStatusDetail: opts.statusDetail ?? "accredited",
      ...(opts.mpPreapprovalId
        ? {
            dadosEmJson: {
              mpPreapprovalId: opts.mpPreapprovalId,
            } as Prisma.InputJsonValue,
          }
        : {}),
    },
  })
}
