/**
 * Cancelamento self-serve da assinatura (dashboard).
 * Extraído da rota para o script E2E chamar o mesmo caminho.
 */

import { AccountStatus, SubscriptionStatus } from "@/generated/prisma/client";
import { notificarAdmin } from "@/lib/admin-notificacoes";
import { formatarData } from "@/lib/format";
import {
  dataFimObrigatoriaParaCancelar,
  pagamentoConfirmadoParaCancelar,
} from "@/lib/assinatura-acesso-server";
import {
  cancelarPreapprovalMp,
  listarPreapprovalsAuthorizedDaConta,
  mensagemErroMp,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";
import { reconciliarPreapprovalComTimeout } from "@/lib/reconcile-preapproval";

export type CancelarAssinaturaResultado =
  | {
      ok: true;
      acessoAte: string;
      accountStatus: AccountStatus;
      subscriptionId: string;
    }
  | { ok: false; error: string; status: number };

export async function cancelarAssinaturaDashboard(
  accountId: string,
): Promise<CancelarAssinaturaResultado> {
  const [subscription, account] = await Promise.all([
    prisma.subscription.findFirst({
      where: { accountId, status: SubscriptionStatus.ATIVA },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        mpPreapprovalId: true,
        mpPaymentId: true,
        mpStatus: true,
        proximaCobranca: true,
        renovaEm: true,
        upgradeParaPlanoId: true,
        plan: { select: { nome: true } },
      },
    }),
    prisma.account.findUnique({
      where: { id: accountId },
      select: { email: true, nome: true },
    }),
  ]);

  if (!subscription) {
    return {
      ok: false,
      error: "Nenhuma assinatura ativa para cancelar.",
      status: 400,
    };
  }

  if ((subscription.plan.nome ?? "").trim().toLowerCase() === "trial") {
    return {
      ok: false,
      error: "Não é possível cancelar o período de trial por aqui.",
      status: 400,
    };
  }

  if (subscription.upgradeParaPlanoId) {
    return {
      ok: false,
      error:
        "Há um upgrade em andamento. Aguarde a confirmação do pagamento ou contate o suporte.",
      status: 400,
    };
  }

  let pagamentoOk = await pagamentoConfirmadoParaCancelar({
    accountId,
    subscriptionId: subscription.id,
    mpStatus: subscription.mpStatus,
    mpPaymentId: subscription.mpPaymentId,
    mpPreapprovalId: subscription.mpPreapprovalId,
  });
  if (!pagamentoOk && subscription.mpPreapprovalId) {
    const r = await reconciliarPreapprovalComTimeout(subscription.id, 4000);
    console.log("[cancelar-assinatura] reconcile on-demand", {
      accountId,
      subscriptionId: subscription.id,
      outcome: r.outcome,
    });
    const subFresh = await prisma.subscription.findUnique({
      where: { id: subscription.id },
      select: {
        mpStatus: true,
        mpPaymentId: true,
        mpPreapprovalId: true,
      },
    });
    pagamentoOk = await pagamentoConfirmadoParaCancelar({
      accountId,
      subscriptionId: subscription.id,
      mpStatus: subFresh?.mpStatus ?? subscription.mpStatus,
      mpPaymentId: subFresh?.mpPaymentId ?? subscription.mpPaymentId,
      mpPreapprovalId:
        subFresh?.mpPreapprovalId ?? subscription.mpPreapprovalId,
    });
  }
  if (!pagamentoOk) {
    return {
      ok: false,
      error:
        "Só é possível cancelar após um pagamento confirmado. Se o problema persistir, contate o suporte.",
      status: 400,
    };
  }

  const dataFim = dataFimObrigatoriaParaCancelar(subscription);
  if (!dataFim.ok) {
    return { ok: false, error: dataFim.error, status: 400 };
  }

  const email = account?.email;
  const idsParaCancelar = new Set<string>();

  if (subscription.mpPreapprovalId) {
    idsParaCancelar.add(subscription.mpPreapprovalId);
  }

  try {
    const autorizados = await listarPreapprovalsAuthorizedDaConta({
      accountId,
      email,
    });
    for (const item of autorizados) {
      idsParaCancelar.add(item.id);
    }
  } catch (err) {
    console.error("[cancelar-assinatura] falha ao listar authorized", {
      accountId,
      mensagem: mensagemErroMp(err),
    });
    if (idsParaCancelar.size === 0) {
      return {
        ok: false,
        error:
          "Não foi possível verificar cobranças no Mercado Pago. Tente novamente.",
        status: 502,
      };
    }
  }

  for (const preapprovalId of idsParaCancelar) {
    try {
      await cancelarPreapprovalMp(preapprovalId);
    } catch (err) {
      console.error("[cancelar-assinatura] Falha ao cancelar PreApproval", {
        accountId,
        preapprovalId,
        mensagem: mensagemErroMp(err),
      });
      return {
        ok: false,
        error:
          mensagemErroMp(err)?.trim() ||
          "Não foi possível cancelar a cobrança automática no Mercado Pago. Tente novamente.",
        status: 502,
      };
    }
  }

  const agora = new Date();
  const periodoAindaVigente = dataFim.fim.getTime() > agora.getTime();
  const novoAccountStatus = periodoAindaVigente
    ? AccountStatus.ATIVO
    : AccountStatus.CANCELADO;

  await prisma.$transaction([
    prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: SubscriptionStatus.CANCELADA,
        canceladaEm: agora,
      },
    }),
    prisma.account.update({
      where: { id: accountId },
      data: { status: novoAccountStatus },
    }),
  ]);

  await notificarAdmin({
    tipo: "CANCELAMENTO",
    titulo: `Cancelamento: ${account?.nome ?? "conta"}`,
    descricao: `${subscription.plan.nome} · acesso até ${formatarData(dataFim.fim)}`,
    url: "/admin/dashboard/cancelados",
    chave: `cancelamento:${subscription.id}`,
  });

  return {
    ok: true,
    acessoAte: dataFim.fim.toISOString(),
    accountStatus: novoAccountStatus,
    subscriptionId: subscription.id,
  };
}
