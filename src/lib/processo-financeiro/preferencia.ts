/**
 * Garante Preference + Subscription PENDENTE com claim durável.
 * Paralelo → um único processo; PENDENTE reutilizável → devolve existente.
 */

import {
  FinancialProcessStatus,
  FinancialProcessTipo,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import { criarPreferencia } from "@/lib/mercadopago";
import type { ContaMpPayer } from "@/lib/mp-payer";
import {
  ProcessoFinanceiroAbertoError,
  atualizarClaimIds,
  adquirirClaim,
} from "@/lib/processo-financeiro/claim";
import {
  chaveOperacaoPreference,
  mpStatusEncerrado,
  pendenteReutilizavel,
} from "@/lib/processo-financeiro/rules";
import { prisma } from "@/lib/prisma";

async function aguardarPreferenceNoClaim(
  claimId: string,
  tentativas = 20,
  intervaloMs = 100,
): Promise<{ preferenceId: string; subscriptionId: string } | null> {
  for (let i = 0; i < tentativas; i++) {
    const claim = await prisma.financialProcessClaim.findUnique({
      where: { id: claimId },
    });
    if (claim?.mpPreferenceId && claim.subscriptionId) {
      return {
        preferenceId: claim.mpPreferenceId,
        subscriptionId: claim.subscriptionId,
      };
    }
    if (claim && claim.status !== FinancialProcessStatus.ABERTO) {
      return null;
    }
    await new Promise((r) => setTimeout(r, intervaloMs));
  }
  return null;
}

export type GarantirPreferenciaResult = {
  preferenceId: string;
  subscriptionId: string;
  precoFinal: number;
  reused: boolean;
  claimId: string;
};

export async function garantirPreferenciaCheckout({
  accountId,
  planId,
  precoFinal,
  planoNome,
  conta,
  baseUrl,
  campanhaId = null,
}: {
  accountId: string;
  planId: string;
  precoFinal: number;
  planoNome: string;
  conta: ContaMpPayer;
  baseUrl: string;
  campanhaId?: string | null;
}): Promise<GarantirPreferenciaResult> {
  const operationKey = chaveOperacaoPreference(accountId);
  const acq = await adquirirClaim({
    accountId,
    tipo: FinancialProcessTipo.PREFERENCE,
    operationKey,
  });

  if (!acq.acquired) {
    // Preferência existente só é reutilizada se o claim sobreviveu à
    // reconciliação MP em adquirirClaim (recurso ainda vivo). Tentativa
    // terminal já encerrou o claim e não chega aqui.
    if (acq.existing?.preferenceId && acq.existing.subscriptionId) {
      return {
        preferenceId: acq.existing.preferenceId,
        subscriptionId: acq.existing.subscriptionId,
        precoFinal,
        reused: true,
        claimId: acq.claim?.id ?? "",
      };
    }
    throw new ProcessoFinanceiroAbertoError(acq.claim, acq.existing);
  }

  const claim = acq.claim;

  if (claim.mpPreferenceId && claim.subscriptionId) {
    return {
      preferenceId: claim.mpPreferenceId,
      subscriptionId: claim.subscriptionId,
      precoFinal,
      reused: true,
      claimId: claim.id,
    };
  }

  // PENDENTE reutilizável já existente (não cancelar/recriar).
  // Tentativa cancelada/recusada NÃO é reutilizada — nova Subscription.
  const pendenteExistente = await prisma.subscription.findFirst({
    where: {
      accountId,
      status: SubscriptionStatus.PENDENTE,
      mpPreferenceId: { not: null },
    },
    orderBy: { criadaEm: "desc" },
  });

  if (
    pendenteExistente?.mpPreferenceId &&
    pendenteReutilizavel({
      subscriptionStatus: pendenteExistente.status,
      mpStatus: pendenteExistente.mpStatus,
      mpPreferenceId: pendenteExistente.mpPreferenceId,
      mpPaymentId: pendenteExistente.mpPaymentId,
      mpPreapprovalId: pendenteExistente.mpPreapprovalId,
    }) &&
    !mpStatusEncerrado(pendenteExistente.mpStatus)
  ) {
    await atualizarClaimIds(claim.id, {
      subscriptionId: pendenteExistente.id,
      mpPreferenceId: pendenteExistente.mpPreferenceId,
      mpPaymentId: pendenteExistente.mpPaymentId,
      mpPreapprovalId: pendenteExistente.mpPreapprovalId,
    });
    return {
      preferenceId: pendenteExistente.mpPreferenceId,
      subscriptionId: pendenteExistente.id,
      precoFinal: Number(pendenteExistente.precoPagoNoMomento),
      reused: true,
      claimId: claim.id,
    };
  }

  // PENDENTE encerrado (cancelled/rejected) — marca CANCELADA (histórico)
  // e cancela PreApproval órfão no MP antes de criar nova tentativa.
  if (
    pendenteExistente &&
    (mpStatusEncerrado(pendenteExistente.mpStatus) ||
      !pendenteReutilizavel({
        subscriptionStatus: pendenteExistente.status,
        mpStatus: pendenteExistente.mpStatus,
        mpPreferenceId: pendenteExistente.mpPreferenceId,
        mpPaymentId: pendenteExistente.mpPaymentId,
        mpPreapprovalId: pendenteExistente.mpPreapprovalId,
      }))
  ) {
    if (pendenteExistente.mpPreapprovalId) {
      try {
        const { cancelarPreapprovalMp } = await import("@/lib/mercadopago");
        await cancelarPreapprovalMp(pendenteExistente.mpPreapprovalId);
      } catch (err) {
        console.log(
          "[checkout] cancelar PA ao encerrar tentativa terminal falhou",
          {
            preapprovalId: pendenteExistente.mpPreapprovalId,
            err,
          },
        );
      }
    }
    await prisma.subscription.updateMany({
      where: {
        id: pendenteExistente.id,
        status: SubscriptionStatus.PENDENTE,
      },
      data: {
        status: SubscriptionStatus.CANCELADA,
        canceladaEm: new Date(),
        ...(pendenteExistente.mpStatus
          ? {}
          : { mpStatus: "canceled" }),
      },
    });
  }

  // Outro request com a mesma operationKey já está criando — aguarda.
  if (acq.reused && !claim.mpPreferenceId) {
    const pronto = await aguardarPreferenceNoClaim(claim.id);
    if (pronto) {
      return {
        ...pronto,
        precoFinal,
        reused: true,
        claimId: claim.id,
      };
    }
    throw new ProcessoFinanceiroAbertoError(claim, {
      preferenceId: claim.mpPreferenceId,
      subscriptionId: claim.subscriptionId,
    });
  }

  // Guarda anti-empilhamento: se ainda houver tentativa VIVA (PA authorized /
  // payment pending) confirmada via GET, NÃO cria nova Preference.
  {
    const { resolverProcessoAbertoComMp } = await import(
      "@/lib/processo-financeiro/reconciliar-aberto-mp"
    );
    const { montarProcessoAbertoInfo } = await import(
      "@/lib/processo-financeiro/estado-aberto"
    );
    const { encontrarPreapprovalAuthorizedVigente, cancelarPreapprovalMp } =
      await import("@/lib/mercadopago");

    const resolvido = await resolverProcessoAbertoComMp(accountId, {
      preferenceId: pendenteExistente?.mpPreferenceId,
      subscriptionId: pendenteExistente?.id,
      paymentId: pendenteExistente?.mpPaymentId,
      preapprovalId: pendenteExistente?.mpPreapprovalId,
    });

    if (resolvido.outcome === "aberto") {
      throw new ProcessoFinanceiroAbertoError(
        resolvido.claim,
        {
          preferenceId: resolvido.processo.preferenceId,
          subscriptionId: resolvido.processo.subscriptionId,
          paymentId: resolvido.processo.paymentId,
          preapprovalId: resolvido.processo.preapprovalId,
        },
        resolvido.processo,
      );
    }

    if (resolvido.outcome === "ativado") {
      throw new ProcessoFinanceiroAbertoError(
        null,
        {
          preferenceId: resolvido.processo.preferenceId,
          subscriptionId: resolvido.processo.subscriptionId,
          paymentId: resolvido.processo.paymentId,
          preapprovalId: resolvido.processo.preapprovalId,
        },
        resolvido.processo,
      );
    }

    // PA authorized órfão (claim já liberado) — confirma via GET.
    const vigente = await encontrarPreapprovalAuthorizedVigente({
      accountId,
      email: conta.email,
    });
    if (vigente) {
      const subDoPa = await prisma.subscription.findFirst({
        where: { accountId, mpPreapprovalId: vigente.id },
        orderBy: { criadaEm: "desc" },
        select: {
          id: true,
          status: true,
          mpStatus: true,
          mpPreferenceId: true,
          mpPaymentId: true,
        },
      });
      const aindaViva =
        !mpStatusEncerrado(subDoPa?.mpStatus) &&
        subDoPa?.status !== SubscriptionStatus.CANCELADA;

      if (aindaViva || !subDoPa) {
        // Reconcilia de novo com o PA encontrado.
        const vivo = await resolverProcessoAbertoComMp(accountId, {
          preapprovalId: vigente.id,
          subscriptionId: subDoPa?.id,
          paymentId: subDoPa?.mpPaymentId,
          preferenceId: subDoPa?.mpPreferenceId,
        });
        if (vivo.outcome === "aberto" || vivo.outcome === "ativado") {
          throw new ProcessoFinanceiroAbertoError(
            vivo.outcome === "aberto" ? vivo.claim : null,
            {
              preferenceId: vivo.processo.preferenceId,
              subscriptionId: vivo.processo.subscriptionId,
              paymentId: vivo.processo.paymentId,
              preapprovalId: vigente.id,
            },
            vivo.processo,
          );
        }
        // Terminal no MP — cancela PA órfão de vez.
        try {
          await cancelarPreapprovalMp(vigente.id);
        } catch (err) {
          console.log(
            "[checkout] cancelar PA órfão terminal antes de nova preference falhou",
            { preapprovalId: vigente.id, err },
          );
        }
        if (subDoPa && subDoPa.status === SubscriptionStatus.PENDENTE) {
          await prisma.subscription.updateMany({
            where: {
              id: subDoPa.id,
              status: SubscriptionStatus.PENDENTE,
            },
            data: {
              status: SubscriptionStatus.CANCELADA,
              canceladaEm: new Date(),
              ...(subDoPa.mpStatus ? {} : { mpStatus: "canceled" }),
            },
          });
        }
      } else {
        // Já CANCELADA localmente — só garante PA cancelled no MP.
        try {
          await cancelarPreapprovalMp(vigente.id);
        } catch (err) {
          console.log(
            "[checkout] cancelar PA de tentativa já encerrada falhou",
            { preapprovalId: vigente.id, err },
          );
        }
      }
    }
  }

  // Antes de criar nova: encerra PENDENTEs órfãs/duplicadas.
  // - Sem mpStatus / já canceled → Cancelado no histórico
  // - Recusa (cc_rejected_*) → preserva mpStatus (Recusado no histórico)
  // - authorized/pending vivos NÃO chegam aqui (guarda MP acima)
  const pendentesRestantes = await prisma.subscription.findMany({
    where: { accountId, status: SubscriptionStatus.PENDENTE },
    select: {
      id: true,
      mpStatus: true,
      mpPreapprovalId: true,
    },
  });

  for (const p of pendentesRestantes) {
    const mp = (p.mpStatus ?? "").toLowerCase();
    const emVoo =
      mp === "authorized" ||
      mp === "pending" ||
      mp === "in_process" ||
      mp === "approved";
    if (emVoo) {
      // Ainda vivo localmente — não empilhar; bloqueia novo checkout.
      const { montarProcessoAbertoInfo } = await import(
        "@/lib/processo-financeiro/estado-aberto"
      );
      throw new ProcessoFinanceiroAbertoError(
        claim,
        {
          preferenceId: claim.mpPreferenceId,
          subscriptionId: p.id,
          preapprovalId: p.mpPreapprovalId,
        },
        montarProcessoAbertoInfo({
          estado: "pending",
          claimId: claim.id,
          preferenceId: claim.mpPreferenceId,
          preapprovalId: p.mpPreapprovalId,
          subscriptionId: p.id,
        }),
      );
    }

    if (p.mpPreapprovalId) {
      try {
        const { cancelarPreapprovalMp } = await import("@/lib/mercadopago");
        await cancelarPreapprovalMp(p.mpPreapprovalId);
      } catch (err) {
        console.log(
          "[checkout] cancelar PA ao limpar PENDENTE terminal falhou",
          { preapprovalId: p.mpPreapprovalId, err },
        );
      }
    }

    await prisma.subscription.updateMany({
      where: { id: p.id, status: SubscriptionStatus.PENDENTE },
      data: {
        status: SubscriptionStatus.CANCELADA,
        canceladaEm: new Date(),
        // Preserva recusa; preenche canceled só se não houver status.
        ...(p.mpStatus && mpStatusEncerrado(p.mpStatus)
          ? {}
          : p.mpStatus
            ? {}
            : { mpStatus: "canceled" }),
      },
    });
  }

  const subscription = await prisma.subscription.create({
    data: {
      accountId,
      planId,
      precoPagoNoMomento: precoFinal,
      status: SubscriptionStatus.PENDENTE,
      campanhaId: campanhaId ?? null,
    },
  });

  await atualizarClaimIds(claim.id, { subscriptionId: subscription.id });

  // HTTP ao MP — fora de qualquer transação Prisma.
  const preference = await criarPreferencia({
    accountId,
    subscriptionId: subscription.id,
    planoNome,
    preco: precoFinal,
    conta,
    baseUrl,
  });

  if (!preference.id) {
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: {
        status: SubscriptionStatus.CANCELADA,
        canceladaEm: new Date(),
        mpStatus: "canceled",
      },
    });
    const { encerrarClaim } = await import("@/lib/processo-financeiro/claim");
    await encerrarClaim(claim.id, FinancialProcessStatus.FALHOU, {
      subscriptionId: subscription.id,
    });
    throw new Error("Falha ao criar Preference no Mercado Pago.");
  }

  await prisma.subscription.update({
    where: { id: subscription.id },
    data: { mpPreferenceId: preference.id },
  });

  await atualizarClaimIds(claim.id, {
    mpPreferenceId: preference.id,
    subscriptionId: subscription.id,
  });

  return {
    preferenceId: preference.id,
    subscriptionId: subscription.id,
    precoFinal,
    reused: false,
    claimId: claim.id,
  };
}
