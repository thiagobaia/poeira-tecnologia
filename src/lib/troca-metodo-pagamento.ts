/**
 * Troca de método agendada (CARTÃO ↔ PIX) — efetivação na renovação.
 * Agendamento: Subscription.trocaMetodoAgendadaPara.
 * Efetivação: worker (≤3 dias da renovação) ou chamada pontual.
 */

import {
  MetodoPagamento,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import {
  cancelarPreapprovalMp,
  listarPreapprovalsAuthorizedDaConta,
  mensagemErroMp,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";

/** Janela: efetivar quando renovação está a ≤3 dias (ou já passou). */
export const TROCA_METODO_ANTECEDENCIA_MS = 3 * 24 * 60 * 60 * 1000;

function dataRenovacao(sub: {
  renovaEm: Date | null;
  proximaCobranca: Date | null;
}): Date | null {
  return sub.renovaEm ?? sub.proximaCobranca ?? null;
}

/**
 * Efetiva a troca agendada de UMA subscription.
 * CARTAO→PIX: cancela PreApproval(s), limpa mpPreapprovalId, marca PIX.
 * PIX→CARTAO: marca CARTAO (PreApproval já criado no agendamento).
 */
export async function efetivarTrocaMetodoAgendada(
  subscriptionId: string,
): Promise<{ outcome: "efetivada" | "skip" | "erro"; motivo?: string }> {
  const sub = await prisma.subscription.findUnique({
    where: { id: subscriptionId },
    select: {
      id: true,
      accountId: true,
      status: true,
      trocaMetodoAgendadaPara: true,
      metodoPagamento: true,
      mpPreapprovalId: true,
      renovaEm: true,
      proximaCobranca: true,
      account: { select: { email: true } },
    },
  });

  if (!sub) return { outcome: "skip", motivo: "inexistente" };
  if (!sub.trocaMetodoAgendadaPara) {
    return { outcome: "skip", motivo: "sem_troca_agendada" };
  }
  if (sub.status !== SubscriptionStatus.ATIVA) {
    return { outcome: "skip", motivo: "nao_ativa" };
  }

  const destino = sub.trocaMetodoAgendadaPara;

  if (destino === MetodoPagamento.PIX) {
    const ids = new Set<string>();
    if (sub.mpPreapprovalId?.trim()) ids.add(sub.mpPreapprovalId.trim());
    try {
      const autorizados = await listarPreapprovalsAuthorizedDaConta({
        accountId: sub.accountId,
        email: sub.account.email,
      });
      for (const item of autorizados) ids.add(item.id);
    } catch (err) {
      console.error("[troca-metodo] listar PA falhou na efetivação", {
        subscriptionId,
        mensagem: mensagemErroMp(err),
      });
    }

    // CRÍTICO: limpa o ponteiro ANTES de cancelar no MP.
    // Se o webhook de cancelled chegar com mpPreapprovalId ainda apontando
    // para este PA + mpStatus accredited, handleSubscriptionPreapproval
    // gravava CANCELADA (plano ativo virava cancelado).
    await prisma.subscription.update({
      where: { id: sub.id },
      data: {
        metodoPagamento: MetodoPagamento.PIX,
        mpPreapprovalId: null,
        trocaMetodoAgendadaPara: null,
      },
    });

    for (const preapprovalId of ids) {
      try {
        await cancelarPreapprovalMp(preapprovalId);
      } catch (err) {
        console.error("[troca-metodo] cancel PA na efetivação falhou", {
          preapprovalId,
          mensagem: mensagemErroMp(err),
        });
        return { outcome: "erro", motivo: "cancel_preapproval_falhou" };
      }
    }

    console.log("[troca-metodo] efetivada CARTAO→PIX", {
      subscriptionId,
      accountId: sub.accountId,
      preapprovalsCancelados: [...ids],
    });
    return { outcome: "efetivada" };
  }

  // PIX→CARTAO (ou BOLETO→CARTAO): PreApproval já existe; só vira o método.
  await prisma.subscription.update({
    where: { id: sub.id },
    data: {
      metodoPagamento: MetodoPagamento.CARTAO,
      trocaMetodoAgendadaPara: null,
    },
  });

  console.log("[troca-metodo] efetivada →CARTAO", {
    subscriptionId,
    accountId: sub.accountId,
    destino,
  });
  return { outcome: "efetivada" };
}

/**
 * Batch: subscriptions ATIVAS com troca agendada e renovação em ≤3 dias.
 */
export async function efetivarTrocasMetodoPendentes(opts?: {
  agora?: Date;
  limite?: number;
}): Promise<{ candidatas: number; efetivadas: number; erros: number }> {
  const agora = opts?.agora ?? new Date();
  const limite = opts?.limite ?? 40;
  const limiar = new Date(agora.getTime() + TROCA_METODO_ANTECEDENCIA_MS);

  const candidatas = await prisma.subscription.findMany({
    where: {
      status: SubscriptionStatus.ATIVA,
      trocaMetodoAgendadaPara: { not: null },
      OR: [
        { renovaEm: { lte: limiar } },
        { proximaCobranca: { lte: limiar } },
      ],
    },
    orderBy: { renovaEm: "asc" },
    take: limite,
    select: { id: true, renovaEm: true, proximaCobranca: true },
  });

  // Só efetivar se a data de renovação realmente está na janela (OR do Prisma
  // pode pegar nulls misturados — filtra em memória).
  const naJanela = candidatas.filter((c) => {
    const d = dataRenovacao(c);
    return d != null && d.getTime() <= limiar.getTime();
  });

  let efetivadas = 0;
  let erros = 0;
  for (const c of naJanela) {
    try {
      const r = await efetivarTrocaMetodoAgendada(c.id);
      if (r.outcome === "efetivada") efetivadas++;
      else if (r.outcome === "erro") erros++;
    } catch (err) {
      erros++;
      console.error("[troca-metodo] falha inesperada na efetivação", {
        subscriptionId: c.id,
        err,
      });
    }
  }

  return { candidatas: naJanela.length, efetivadas, erros };
}

/** Agenda CARTÃO→PIX sem cancelar PreApproval nem alterar status. */
export async function agendarTrocaMetodoParaPix(opts: {
  subscriptionId: string;
}): Promise<void> {
  await prisma.subscription.update({
    where: { id: opts.subscriptionId },
    data: {
      trocaMetodoAgendadaPara: MetodoPagamento.PIX,
      // Mantém metodoPagamento, mpPreapprovalId, mpStatus, status.
    },
  });
}

/** Cancela o agendamento sem mexer no método vigente nem no PreApproval ativo. */
export async function cancelarTrocaMetodoAgendada(opts: {
  subscriptionId: string;
  accountId: string;
  /** Se PIX→CARTAO criou PA futuro, cancela esse PA e limpa o ponteiro. */
  reverterPreapprovalFuturo?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const sub = await prisma.subscription.findUnique({
    where: { id: opts.subscriptionId },
    select: {
      id: true,
      accountId: true,
      trocaMetodoAgendadaPara: true,
      metodoPagamento: true,
      mpPreapprovalId: true,
      account: { select: { email: true } },
    },
  });

  if (!sub || sub.accountId !== opts.accountId) {
    return { ok: false, error: "Assinatura não encontrada." };
  }
  if (!sub.trocaMetodoAgendadaPara) {
    return { ok: false, error: "Não há troca de método agendada." };
  }

  // PIX→CARTAO: PreApproval futuro foi criado no agendamento — desfaz.
  if (
    opts.reverterPreapprovalFuturo !== false &&
    sub.trocaMetodoAgendadaPara === MetodoPagamento.CARTAO &&
    sub.metodoPagamento !== MetodoPagamento.CARTAO &&
    sub.mpPreapprovalId?.trim()
  ) {
    try {
      await cancelarPreapprovalMp(sub.mpPreapprovalId.trim());
    } catch (err) {
      console.error("[troca-metodo] cancel PA ao desfazer troca falhou", {
        preapprovalId: sub.mpPreapprovalId,
        mensagem: mensagemErroMp(err),
      });
      return {
        ok: false,
        error:
          mensagemErroMp(err)?.trim() ||
          "Não foi possível cancelar a cobrança futura. Tente novamente.",
      };
    }
    await prisma.subscription.update({
      where: { id: sub.id },
      data: {
        trocaMetodoAgendadaPara: null,
        mpPreapprovalId: null,
      },
    });
  } else {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: { trocaMetodoAgendadaPara: null },
    });
  }

  console.log("[troca-metodo] agendamento cancelado", {
    subscriptionId: sub.id,
    accountId: opts.accountId,
  });
  return { ok: true };
}
