/**
 * Server-only: aplicar / reverter compra de pacote após cobrança proporcional.
 * Espelha aplicarUpgradeAcreditado / reverterUpgradeRecusado.
 * Nunca importar em Client Components.
 */

import {
  MetodoPagamento,
  PaymentAttemptMotivo,
  PaymentAttemptStatus,
  SubscriptionStatus,
  type Prisma,
} from "@/generated/prisma/client";
import { valorMensalConta } from "@/lib/conta-valor";
import {
  atualizarValorAssinaturaRecorrente,
  mensagemErroMp,
  mercadopagoConfigurado,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";

export type ItemCompraPacoteJson = {
  pacoteId: string;
  quantidade: number;
  nome: string;
  precoUnitario: number;
};

export type DadosCompraPacoteJson = {
  itens: ItemCompraPacoteJson[];
  valorProporcional: number;
  valorMensalAcrescimo: number;
  diasRestantes: number;
  diasNoCiclo: number;
  /** true após aplicarPacoteAcreditado — evita re-incrementar quantidade. */
  aplicado?: boolean;
};

export function parseDadosCompraPacote(
  raw: Prisma.JsonValue | null | undefined,
): DadosCompraPacoteJson | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.itens)) return null;
  const itens: ItemCompraPacoteJson[] = [];
  for (const item of obj.itens) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    if (typeof row.pacoteId !== "string" || !row.pacoteId.trim()) continue;
    const quantidade = Math.max(1, Math.floor(Number(row.quantidade) || 1));
    itens.push({
      pacoteId: row.pacoteId.trim(),
      quantidade,
      nome: typeof row.nome === "string" ? row.nome : "Pacote",
      precoUnitario: Number(row.precoUnitario) || 0,
    });
  }
  if (itens.length === 0) return null;
  return {
    itens,
    valorProporcional: Number(obj.valorProporcional) || 0,
    valorMensalAcrescimo: Number(obj.valorMensalAcrescimo) || 0,
    diasRestantes: Number(obj.diasRestantes) || 0,
    diasNoCiclo: Number(obj.diasNoCiclo) || 30,
    aplicado: obj.aplicado === true,
  };
}

/**
 * Após pagamento proporcional acreditado:
 * 1) Ativa/cria AccountPacote dos itens da tentativa
 * 2) Atualiza precoPagoNoMomento = plano + pacotes
 * 3) Se CARTAO + PreApproval: PUT transaction_amount
 * Não mexe em renovaEm / metodoPagamento.
 */
export async function aplicarPacoteAcreditado(opts: {
  accountId: string;
  subscriptionId: string;
  paymentId?: string | null;
  attemptId?: string | null;
}): Promise<{ aplicou: boolean; nomes?: string[] }> {
  const attempt = await resolverTentativaPacote(opts);
  if (!attempt) return { aplicou: false };

  const dados = parseDadosCompraPacote(attempt.dadosEmJson);
  if (!dados) return { aplicou: false };

  const sub = await prisma.subscription.findUnique({
    where: { id: opts.subscriptionId },
    select: {
      id: true,
      accountId: true,
      status: true,
      mpStatus: true,
      mpPreapprovalId: true,
      metodoPagamento: true,
      plan: { select: { nome: true } },
    },
  });

  if (!sub || sub.accountId !== opts.accountId) {
    return { aplicou: false };
  }
  if (sub.status !== SubscriptionStatus.ATIVA) {
    return { aplicou: false };
  }

  // Idempotente: `aplicado` no JSON evita re-incrementar quantidade.
  if (!dados.aplicado) {
    for (const item of dados.itens) {
      const existente = await prisma.accountPacote.findUnique({
        where: {
          accountId_pacoteId: {
            accountId: opts.accountId,
            pacoteId: item.pacoteId,
          },
        },
        select: {
          id: true,
          ativo: true,
          quantidade: true,
          suspensoPorPlano: true,
        },
      });

      if (existente?.ativo && !existente.suspensoPorPlano) {
        await prisma.accountPacote.update({
          where: { id: existente.id },
          data: {
            origem: "COMPRADO",
            suspensoPorPlano: false,
            cancelamentoAgendadoEm: null,
            quantidadeCancelamentoAgendada: null,
            quantidade: Math.max(1, existente.quantidade) + item.quantidade,
          },
        });
      } else {
        await prisma.accountPacote.upsert({
          where: {
            accountId_pacoteId: {
              accountId: opts.accountId,
              pacoteId: item.pacoteId,
            },
          },
          create: {
            accountId: opts.accountId,
            pacoteId: item.pacoteId,
            origem: "COMPRADO",
            ativo: true,
            suspensoPorPlano: false,
            cancelamentoAgendadoEm: null,
            quantidadeCancelamentoAgendada: null,
            quantidade: item.quantidade,
          },
          update: {
            origem: "COMPRADO",
            ativo: true,
            suspensoPorPlano: false,
            cancelamentoAgendadoEm: null,
            quantidadeCancelamentoAgendada: null,
            quantidade: item.quantidade,
          },
        });
      }
    }
  }

  const dadosMarcados = {
    ...dados,
    aplicado: true,
  } as unknown as Prisma.InputJsonValue;

  await prisma.paymentAttempt.update({
    where: { id: attempt.id },
    data: {
      status: PaymentAttemptStatus.ACREDITADO,
      mpStatus: "accredited",
      mpStatusDetail: "accredited",
      dadosEmJson: dadosMarcados,
      ...(opts.paymentId ? { mpPaymentId: opts.paymentId } : {}),
    },
  });

  await sincronizarValorRecorrentePacotes({
    accountId: opts.accountId,
    subscriptionId: sub.id,
    mpPreapprovalId: sub.mpPreapprovalId,
    metodoPagamento: sub.metodoPagamento,
    planoNome: sub.plan.nome,
  });

  // Cura legado: Pix de pacote antigo podia sobrescrever mpStatus do plano.
  const mpAtual = (sub.mpStatus ?? "").trim().toLowerCase();
  if (mpAtual !== "accredited") {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { mpStatus: "accredited" },
    });
  }

  console.log("[pacotes] compra aplicada", {
    accountId: opts.accountId,
    subscriptionId: sub.id,
    attemptId: attempt.id,
    paymentId: opts.paymentId ?? null,
    itens: dados.itens.map((i) => i.pacoteId),
  });

  return { aplicou: true, nomes: dados.itens.map((i) => i.nome) };
}

/** Atualiza precoPagoNoMomento e, se cartão+PreApproval, PUT transaction_amount. */
export async function sincronizarValorRecorrentePacotes(opts: {
  accountId: string;
  subscriptionId: string;
  mpPreapprovalId: string | null;
  metodoPagamento: MetodoPagamento | null;
  planoNome: string;
}): Promise<number> {
  const valorMensal = await valorMensalConta(opts.accountId);
  await prisma.subscription.update({
    where: { id: opts.subscriptionId },
    data: { precoPagoNoMomento: valorMensal.total },
  });

  if (
    mercadopagoConfigurado() &&
    opts.mpPreapprovalId &&
    opts.metodoPagamento === MetodoPagamento.CARTAO
  ) {
    try {
      await atualizarValorAssinaturaRecorrente({
        preapprovalId: opts.mpPreapprovalId,
        valor: valorMensal.total,
        motivo: `Poeira Tecnologia — ${opts.planoNome} + pacotes`,
      });
    } catch (err) {
      console.error("[pacotes] sync preapproval após compra falhou", {
        accountId: opts.accountId,
        subscriptionId: opts.subscriptionId,
        mensagem: mensagemErroMp(err),
      });
    }
  }

  return valorMensal.total;
}

/** Recusa / expiração: marca tentativa recusada; não cria pacotes. */
export async function reverterPacoteRecusado(opts: {
  accountId: string;
  subscriptionId: string;
  paymentId?: string | null;
  attemptId?: string | null;
  mpStatus?: string | null;
}): Promise<void> {
  const attempt = await resolverTentativaPacote(opts);
  if (!attempt) return;
  if (attempt.status === PaymentAttemptStatus.ACREDITADO) return;

  await prisma.paymentAttempt.update({
    where: { id: attempt.id },
    data: {
      status: PaymentAttemptStatus.RECUSADO,
      mpStatus: opts.mpStatus ?? attempt.mpStatus ?? "rejected",
      mpStatusDetail: opts.mpStatus ?? "rejected",
      ...(opts.paymentId ? { mpPaymentId: opts.paymentId } : {}),
    },
  });
}

/**
 * Se o paymentId pertence a uma tentativa PACOTE, aplica e retorna true.
 * Usado no webhook / poll para curto-circuitar ativação de assinatura.
 */
export async function tentarAplicarPacotePorPagamento(opts: {
  accountId: string;
  subscriptionId: string;
  paymentId: string;
}): Promise<boolean> {
  const attempt = await prisma.paymentAttempt.findFirst({
    where: {
      subscriptionId: opts.subscriptionId,
      mpPaymentId: opts.paymentId,
      motivo: PaymentAttemptMotivo.PACOTE,
    },
    select: { id: true },
  });
  if (!attempt) return false;

  const { aplicou } = await aplicarPacoteAcreditado({
    accountId: opts.accountId,
    subscriptionId: opts.subscriptionId,
    paymentId: opts.paymentId,
    attemptId: attempt.id,
  });
  return aplicou;
}

export async function tentarReverterPacotePorPagamento(opts: {
  accountId: string;
  subscriptionId: string;
  paymentId: string;
  mpStatus?: string | null;
}): Promise<boolean> {
  const attempt = await prisma.paymentAttempt.findFirst({
    where: {
      subscriptionId: opts.subscriptionId,
      mpPaymentId: opts.paymentId,
      motivo: PaymentAttemptMotivo.PACOTE,
    },
    select: { id: true },
  });
  if (!attempt) return false;

  await reverterPacoteRecusado({
    accountId: opts.accountId,
    subscriptionId: opts.subscriptionId,
    paymentId: opts.paymentId,
    attemptId: attempt.id,
    mpStatus: opts.mpStatus,
  });
  return true;
}

async function resolverTentativaPacote(opts: {
  subscriptionId: string;
  paymentId?: string | null;
  attemptId?: string | null;
}) {
  if (opts.attemptId) {
    const byId = await prisma.paymentAttempt.findFirst({
      where: {
        id: opts.attemptId,
        subscriptionId: opts.subscriptionId,
        motivo: PaymentAttemptMotivo.PACOTE,
      },
      select: {
        id: true,
        status: true,
        dadosEmJson: true,
        mpStatus: true,
        mpPaymentId: true,
      },
    });
    if (byId) return byId;
  }

  if (opts.paymentId) {
    const byPay = await prisma.paymentAttempt.findFirst({
      where: {
        subscriptionId: opts.subscriptionId,
        mpPaymentId: opts.paymentId,
        motivo: PaymentAttemptMotivo.PACOTE,
      },
      select: {
        id: true,
        status: true,
        dadosEmJson: true,
        mpStatus: true,
        mpPaymentId: true,
      },
    });
    if (byPay) return byPay;
  }

  return prisma.paymentAttempt.findFirst({
    where: {
      subscriptionId: opts.subscriptionId,
      motivo: PaymentAttemptMotivo.PACOTE,
      status: {
        in: [PaymentAttemptStatus.PENDENTE, PaymentAttemptStatus.ACREDITADO],
      },
    },
    orderBy: { criadaEm: "desc" },
    select: {
      id: true,
      status: true,
      dadosEmJson: true,
      mpStatus: true,
      mpPaymentId: true,
    },
  });
}
