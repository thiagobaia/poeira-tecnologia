/**
 * Reativa assinatura CANCELADA com período pago ainda vigente.
 * Cria (ou reusa) PreApproval authorized e volta status para ATIVA.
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
import {
  billingE2eStubAtivo,
  e2eStubCreatePreapproval,
} from "@/lib/billing-e2e-stub";
import {
  criarPreapprovalDoCartaoSalvo,
  mensagemErroMp,
  mercadopagoConfigurado,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";
import { valorMensalConta } from "@/lib/conta-valor";

export type ReativarAssinaturaResultado =
  | {
      ok: true;
      subscriptionId: string;
      preapprovalId: string | null;
    }
  | { ok: false; error: string; status: number };

export async function reativarAssinaturaCanceladaComAcesso(
  accountId: string,
): Promise<ReativarAssinaturaResultado> {
  const agora = new Date();
  const [account, subscriptions] = await Promise.all([
    prisma.account.findUnique({
      where: { id: accountId },
      select: {
        email: true,
        mpCustomerId: true,
        mpCardId: true,
      },
    }),
    prisma.subscription.findMany({
      where: { accountId },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
      take: 30,
    }),
  ]);

  if (!account) {
    return { ok: false, error: "Conta não encontrada.", status: 404 };
  }

  const ativa = subscriptions.find((s) => s.status === SubscriptionStatus.ATIVA);
  if (ativa) {
    return {
      ok: false,
      error: "Já existe uma assinatura ativa.",
      status: 400,
    };
  }

  const cancelada = subscriptions.find((s) => {
    if (s.status !== SubscriptionStatus.CANCELADA) return false;
    if (!subscriptionTemPagamentoAcreditado(s)) return false;
    const fim = fimPeriodoPago(s);
    return Boolean(fim && fim.getTime() > agora.getTime());
  });

  if (!cancelada) {
    return {
      ok: false,
      error:
        "Só é possível reativar com assinatura cancelada e acesso restante. Escolha um plano em /precos.",
      status: 400,
    };
  }

  const renovacao = cancelada.proximaCobranca ?? cancelada.renovaEm;
  const valorMensal = await valorMensalConta(accountId);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://poeira.tech";

  let preapprovalId: string | null = cancelada.mpPreapprovalId?.trim() || null;

  const metodo =
    cancelada.metodoPagamento === MetodoPagamento.PIX
      ? MetodoPagamento.PIX
      : MetodoPagamento.CARTAO;

  if (metodo === MetodoPagamento.CARTAO) {
    if (billingE2eStubAtivo()) {
      const pa = e2eStubCreatePreapproval({
        accountId,
        subscriptionId: cancelada.id,
        status: "authorized",
        nextPaymentDate: renovacao?.toISOString() ?? null,
        amount: valorMensal.total,
      });
      preapprovalId = pa.id;
    } else if (
      mercadopagoConfigurado() &&
      account.mpCustomerId?.trim() &&
      account.mpCardId?.trim()
    ) {
      try {
        const criado = await criarPreapprovalDoCartaoSalvo({
          accountId,
          subscriptionId: cancelada.id,
          planoNome: cancelada.plan.nome,
          valorMensal: valorMensal.total,
          email: account.email,
          customerId: account.mpCustomerId,
          cardId: account.mpCardId,
          baseUrl,
          startDate: renovacao?.toISOString() ?? new Date().toISOString(),
        });
        preapprovalId = criado.preapprovalId;
      } catch (err) {
        return {
          ok: false,
          error:
            mensagemErroMp(err)?.trim() ||
            "Não foi possível reativar a cobrança no cartão. Tente novamente.",
          status: 502,
        };
      }
    } else if (!preapprovalId) {
      return {
        ok: false,
        error:
          "Não há cartão salvo para reativar. Cadastre um cartão ou escolha um plano em /precos.",
        status: 400,
      };
    }
  }

  await prisma.$transaction([
    prisma.subscription.update({
      where: { id: cancelada.id },
      data: {
        status: SubscriptionStatus.ATIVA,
        canceladaEm: null,
        metodoPagamento: metodo,
        ...(preapprovalId ? { mpPreapprovalId: preapprovalId } : {}),
        // Preserva mpStatus accredited do período vigente.
      },
    }),
    prisma.account.update({
      where: { id: accountId },
      data: { status: AccountStatus.ATIVO },
    }),
  ]);

  console.log("[reativar-assinatura] reativada", {
    accountId,
    subscriptionId: cancelada.id,
    preapprovalId,
    metodo,
  });

  return {
    ok: true,
    subscriptionId: cancelada.id,
    preapprovalId,
  };
}
