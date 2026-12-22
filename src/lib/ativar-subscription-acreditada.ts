/**
 * Ativação canônica após payment approved + accredited.
 * Idempotente. Encerra acesso provisório. Nunca reativa Subscription CANCELADA.
 */

import {
  AccountStatus,
  FinancialProcessStatus,
  PlanType,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import { dadosLimparAcessoProvisorio } from "@/lib/acesso-provisorio";
import { descongelarExtrasCobertosPeloPlano } from "@/lib/congelar-extras";
import { respeitarCortesiaAte } from "@/lib/cortesia";
import {
  cancelarPreapprovalMp,
  mensagemErroMp,
} from "@/lib/mercadopago";
import { encerrarClaim } from "@/lib/processo-financeiro/claim";
import { prisma } from "@/lib/prisma";

export type DadosAtivacaoAcreditada = {
  mpPaymentId: string;
  mpStatus: string;
  mpCardLastFour?: string | null;
  mpCardBrand?: string | null;
  mpPreapprovalId?: string | null;
  proximaCobranca?: Date;
  renovaEm?: Date;
};

/**
 * Ativa a subscription SOMENTE após payment accredited.
 * Idempotente: se já ATIVA com o mesmo paymentId+accredited, não reprocessa.
 * Subscription CANCELADA nunca é reativada (tentativa terminal).
 */
export async function ativarSubscriptionAposPagamentoAcreditado(
  accountId: string,
  subscriptionId: string,
  subscriptionData: DadosAtivacaoAcreditada,
): Promise<{ ativou: boolean; jaEstavaAtiva: boolean }> {
  const atual = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: {
      status: true,
      mpPaymentId: true,
      mpStatus: true,
      mpPreapprovalId: true,
      cortesiaAte: true,
      plan: { select: { tipo: true } },
    },
  });

  if (!atual) {
    return { ativou: false, jaEstavaAtiva: false };
  }

  // Tentativa/PreApproval cancelado é terminal — não reativar.
  if (atual.status === SubscriptionStatus.CANCELADA) {
    console.log(
      `[ativacao] Subscription CANCELADA — não reativa — account ${accountId}`,
    );
    return { ativou: false, jaEstavaAtiva: false };
  }

  const jaProcessado =
    atual.status === SubscriptionStatus.ATIVA &&
    atual.mpPaymentId === subscriptionData.mpPaymentId &&
    atual.mpStatus === "accredited";

  if (jaProcessado) {
    console.log(
      `[ativacao] Idempotente — pagamento já acreditado — account ${accountId}`,
    );
    return { ativou: false, jaEstavaAtiva: true };
  }

  const jaEstavaAtiva = atual.status === SubscriptionStatus.ATIVA;
  const preapprovalVigente =
    subscriptionData.mpPreapprovalId ?? atual.mpPreapprovalId ?? null;

  const datasCobranca = respeitarCortesiaAte(atual.cortesiaAte, {
    proximaCobranca: subscriptionData.proximaCobranca,
    renovaEm: subscriptionData.renovaEm,
  });
  const dadosPersistir = {
    ...subscriptionData,
    ...datasCobranca,
  };

  const outrasAtivas = await prisma.subscription.findMany({
    where: {
      accountId,
      status: SubscriptionStatus.ATIVA,
      id: { not: subscriptionId },
      mpPreapprovalId: { not: null },
    },
    select: { id: true, mpPreapprovalId: true },
  });

  for (const outra of outrasAtivas) {
    if (!outra.mpPreapprovalId) continue;
    // Mesmo PreApproval reusado na troca de plano — NÃO cancelar no MP.
    if (
      preapprovalVigente &&
      outra.mpPreapprovalId === preapprovalVigente
    ) {
      console.log(
        "[ativacao] PreApproval compartilhado na troca de plano — sem cancelar no MP",
        outra.mpPreapprovalId,
      );
      continue;
    }
    try {
      console.log(
        "[ativacao] Cancelando PreApproval da assinatura anterior",
        outra.mpPreapprovalId,
      );
      await cancelarPreapprovalMp(outra.mpPreapprovalId);
    } catch (err) {
      console.error(
        "[ativacao] Falha ao cancelar PreApproval anterior (seguindo)",
        {
          preapprovalId: outra.mpPreapprovalId,
          mensagem: mensagemErroMp(err),
        },
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.subscription.update({
      where: { id: subscriptionId },
      data: {
        status: SubscriptionStatus.ATIVA,
        ...dadosPersistir,
        ...dadosLimparAcessoProvisorio(),
      },
    });

    // Oferta Fundador é de uso único: cancelou e voltou → preço normal.
    if (atual.plan.tipo === PlanType.FUNDADOR) {
      await tx.account.update({
        where: { id: accountId },
        data: { elegivelFundador: false },
      });
    }

    await tx.subscription.updateMany({
      where: {
        accountId,
        status: SubscriptionStatus.ATIVA,
        id: { not: subscriptionId },
      },
      data: {
        status: SubscriptionStatus.CANCELADA,
        canceladaEm: new Date(),
        // Não sobrescreve mpStatus — preserva "accredited" se a anterior era paga.
      },
    });

    await tx.account.update({
      where: { id: accountId },
      data: { status: AccountStatus.ATIVO },
    });
  });

  const planoAtivo = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: {
      plan: {
        select: {
          maxUnidades: true,
          temasLiberados: true,
          paletasLiberadas: true,
        },
      },
    },
  });
  if (planoAtivo?.plan) {
    await descongelarExtrasCobertosPeloPlano(accountId, planoAtivo.plan);
  }

  // Claim do checkout → CONCLUIDO (idempotente se já encerrado).
  const claim = await prisma.financialProcessClaim.findFirst({
    where: {
      accountId,
      status: FinancialProcessStatus.ABERTO,
    },
  });
  if (claim) {
    await encerrarClaim(claim.id, FinancialProcessStatus.CONCLUIDO, {
      subscriptionId,
      mpPaymentId: subscriptionData.mpPaymentId,
      mpPreapprovalId: preapprovalVigente,
    });
  }

  return { ativou: true, jaEstavaAtiva };
}
