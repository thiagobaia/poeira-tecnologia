/**
 * Cadastro/troca de cartão no dashboard (mesmo caminho da rota).
 */

import {
  AccountStatus,
  MetodoPagamento,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import {
  fimPeriodoPago,
  subscriptionTemPagamentoAcreditado,
} from "@/lib/assinatura-acesso";
import { valorMensalConta } from "@/lib/conta-valor";
import { mensagemErroMp, salvarCartaoSemCobrar } from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";

export type AtualizarCartaoResultado =
  | {
      ok: true;
      reativado: boolean;
      cardLastFour: string | null;
      cardBrand: string | null;
      preapprovalId?: string;
      subscriptionId: string;
    }
  | { ok: false; error: string; status: number };

export async function atualizarCartaoDashboard(opts: {
  accountId: string;
  cardTokenId: string;
  deviceSessionId?: string;
}): Promise<AtualizarCartaoResultado> {
  const agora = new Date();
  const [account, subscriptions] = await Promise.all([
    prisma.account.findUnique({
      where: { id: opts.accountId },
      select: {
        email: true,
        mpCustomerId: true,
        mpCardId: true,
      },
    }),
    prisma.subscription.findMany({
      where: { accountId: opts.accountId },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
      take: 30,
    }),
  ]);

  if (!account) {
    return { ok: false, error: "Conta não encontrada.", status: 404 };
  }

  const ativa = subscriptions.find((s) => s.status === SubscriptionStatus.ATIVA);
  const canceladaComAcesso = subscriptions.find((s) => {
    if (s.status !== SubscriptionStatus.CANCELADA) return false;
    if (!subscriptionTemPagamentoAcreditado(s)) return false;
    const fim = fimPeriodoPago(s);
    return Boolean(fim && fim.getTime() > agora.getTime());
  });
  const subscription = ativa ?? canceladaComAcesso;

  if (!subscription) {
    return {
      ok: false,
      error: "Nenhuma assinatura ativa para vincular o cartão.",
      status: 400,
    };
  }

  if (subscription.upgradeParaPlanoId) {
    return {
      ok: false,
      error:
        "Há um upgrade em andamento. Aguarde a confirmação antes de trocar o cartão.",
      status: 400,
    };
  }

  const reativando = subscription.status === SubscriptionStatus.CANCELADA;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://poeira.tech";
  const valorMensal = await valorMensalConta(opts.accountId);

  try {
    const result = await salvarCartaoSemCobrar({
      accountId: opts.accountId,
      subscriptionId: subscription.id,
      planoNome: subscription.plan.nome,
      valorMensal: valorMensal.total,
      email: account.email,
      cardTokenId: opts.cardTokenId,
      mpCustomerId: account.mpCustomerId,
      mpPreapprovalId: reativando ? null : subscription.mpPreapprovalId,
      baseUrl,
      deviceSessionId: opts.deviceSessionId,
      renovaEm: subscription.renovaEm ?? subscription.proximaCobranca,
      criarPreapproval: true,
    });

    await prisma.$transaction([
      prisma.account.update({
        where: { id: opts.accountId },
        data: {
          mpCustomerId: result.customerId,
          mpCardId: result.cardId,
          ...(reativando ? { status: AccountStatus.ATIVO } : {}),
        },
      }),
      prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          metodoPagamento: MetodoPagamento.CARTAO,
          mpCardLastFour: result.cardLastFour,
          mpCardBrand: result.cardBrand,
          ...(reativando
            ? {
                status: SubscriptionStatus.ATIVA,
                canceladaEm: null,
              }
            : {}),
          ...(result.preapprovalId
            ? { mpPreapprovalId: result.preapprovalId }
            : {}),
          ...(result.preapprovalStatus &&
          (subscription.mpStatus ?? "").toLowerCase() !== "accredited"
            ? { mpStatus: result.preapprovalStatus }
            : {}),
          ...(result.nextPaymentDate && !reativando
            ? {
                proximaCobranca: new Date(result.nextPaymentDate),
                renovaEm: new Date(result.nextPaymentDate),
              }
            : {}),
        },
      }),
    ]);

    return {
      ok: true,
      reativado: reativando,
      cardLastFour: result.cardLastFour,
      cardBrand: result.cardBrand,
      preapprovalId: result.preapprovalId,
      subscriptionId: subscription.id,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        mensagemErroMp(error)?.trim() ||
        "Não foi possível salvar o cartão.",
      status: 502,
    };
  }
}
