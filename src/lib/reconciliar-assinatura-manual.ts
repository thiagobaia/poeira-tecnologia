/**
 * Reconciliação manual sob demanda (botão "Atualizar informações" no Meu Plano).
 * Reusa `resolverProcessoAbertoComMp` + sync de provisório expirado — não inventa
 * regras novas. Rate limit simples por conta para não martelar o MP.
 */

import {
  encontrarNovaTentativaAposCancelamento,
  encontrarUltimaTentativaPagamentoParaTimeline,
} from "@/lib/assinatura-acesso";
import {
  carregarSubscriptionsAcesso,
  sincronizarStatusAposPeriodoPago,
} from "@/lib/assinatura-acesso-server";
import { sincronizarAcessosProvisoriosDaConta } from "@/lib/acesso-provisorio-server";
import {
  cancelarPreapprovalOrfaoSeRecusado,
} from "@/lib/estado-conta-canonico-server";
import {
  assinaturaParaEstadoCanonico,
  estadoCanonicoParaModoExibicao,
  estadoContaCanonico,
} from "@/lib/estado-conta-canonico";
import { cobraRecusada } from "@/lib/mp-cobranca-status";
import { resolverProcessoAbertoComMp } from "@/lib/processo-financeiro/reconciliar-aberto-mp";
import { prisma } from "@/lib/prisma";
import type { SnapshotTimelinePagamento } from "@/lib/timeline-pagamento";
import { resolverConfirmadoEmCobrancaVigente } from "@/lib/timeline-pagamento";

export type { SnapshotTimelinePagamento } from "@/lib/timeline-pagamento";

const RATE_LIMIT_MS = 12_000;

const ultimaChecagemPorConta = new Map<string, number>();

export type ResultadoReconciliacaoManual =
  | {
      ok: true;
      snapshot: SnapshotTimelinePagamento;
      outcome: "ativado" | "liberado" | "aberto" | "sem_processo";
    }
  | {
      ok: false;
      error: string;
      retryAfterMs?: number;
      snapshot?: SnapshotTimelinePagamento;
    };

export function montarSnapshotTimelinePagamento(opts: {
  estado: ReturnType<typeof estadoContaCanonico>;
  sub: {
    id: string;
    criadaEm: Date;
    acessoProvisorioIniciadoEm: Date | null;
    canceladaEm: Date | null;
    mpStatus: string | null;
    metodoPagamento: "CARTAO" | "PIX" | "BOLETO" | null;
    proximaCobranca?: Date | null;
    renovaEm?: Date | null;
    acessoProvisorioAte?: Date | null;
  } | null;
  agora?: Date;
  /**
   * Bug 6: sob CANCELADO_COM_ACESSO, força timeline de processamento
   * da nova tentativa (sem alterar o estado canônico serializado).
   */
  novaTentativaEmAndamento?: boolean;
}): SnapshotTimelinePagamento {
  const agora = opts.agora ?? new Date();
  const { estado, sub } = opts;
  const tentativaRecusada = Boolean(sub && cobraRecusada(sub.mpStatus));
  const aindaProcessando =
    Boolean(opts.novaTentativaEmAndamento) ||
    (!tentativaRecusada &&
      (estado.estado === "PROVISORIO" ||
        estado.estado === "AGUARDANDO_CONFIRMACAO" ||
        estado.estado === "AGUARDANDO_PIX"));
  const proxima =
    sub?.proximaCobranca ?? sub?.renovaEm ?? null;

  return {
    estado: estado.estado,
    modoPlano: estadoCanonicoParaModoExibicao(estado.estado),
    mensagem: opts.novaTentativaEmAndamento
      ? "Nova assinatura em andamento. Aguardando confirmação do pagamento."
      : estado.mensagem,
    acessoProvisorioAte:
      (opts.novaTentativaEmAndamento
        ? sub?.acessoProvisorioAte?.toISOString()
        : estado.acessoProvisorioAte?.toISOString()) ?? null,
    subscriptionId: sub?.id ?? null,
    criadaEm: sub?.criadaEm.toISOString() ?? null,
    acessoProvisorioIniciadoEm:
      sub?.acessoProvisorioIniciadoEm?.toISOString() ?? null,
    canceladaEm: sub?.canceladaEm?.toISOString() ?? null,
    mpStatus: sub?.mpStatus ?? null,
    metodoPagamento: sub?.metodoPagamento ?? null,
    proximaCobranca: proxima?.toISOString() ?? null,
    confirmadoEm: resolverConfirmadoEmCobrancaVigente({
      estado: estado.estado,
      acessoProvisorioIniciadoEm: sub?.acessoProvisorioIniciadoEm ?? null,
      criadaEm: sub?.criadaEm ?? null,
    }),
    aindaProcessando,
    ultimaAtualizacao: agora.toISOString(),
  };
}

function subParaSnapshotTimeline(
  sub: {
    id: string;
    criadaEm: Date;
    acessoProvisorioIniciadoEm: Date | null;
    canceladaEm: Date | null;
    mpStatus: string | null;
    metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | null;
    proximaCobranca?: Date | null;
    renovaEm?: Date | null;
    acessoProvisorioAte?: Date | null;
  } | null,
) {
  if (!sub) return null;
  return {
    id: sub.id,
    criadaEm: sub.criadaEm,
    acessoProvisorioIniciadoEm: sub.acessoProvisorioIniciadoEm,
    canceladaEm: sub.canceladaEm,
    mpStatus: sub.mpStatus,
    metodoPagamento: sub.metodoPagamento ?? null,
    proximaCobranca: sub.proximaCobranca ?? null,
    renovaEm: sub.renovaEm ?? null,
    acessoProvisorioAte: sub.acessoProvisorioAte ?? null,
  };
}

function montarSnapshot(opts: {
  estado: ReturnType<typeof estadoContaCanonico>;
  subscriptions: Parameters<
    typeof encontrarUltimaTentativaPagamentoParaTimeline
  >[0];
  agora: Date;
}): SnapshotTimelinePagamento {
  const novaTentativa =
    opts.estado.estado === "CANCELADO_COM_ACESSO"
      ? encontrarNovaTentativaAposCancelamento(opts.subscriptions, opts.agora)
      : null;
  const subTimeline =
    novaTentativa ??
    encontrarUltimaTentativaPagamentoParaTimeline(opts.subscriptions);
  return montarSnapshotTimelinePagamento({
    estado: opts.estado,
    sub: subParaSnapshotTimeline(subTimeline),
    agora: opts.agora,
    novaTentativaEmAndamento: Boolean(novaTentativa),
  });
}

/**
 * Consulta o MP na hora (GET payment/preapproval), aplica o resultado real
 * e devolve o estado canônico atualizado para a UI.
 */
export async function reconciliarAssinaturaManual(
  accountId: string,
): Promise<ResultadoReconciliacaoManual> {
  const agora = new Date();
  const ultima = ultimaChecagemPorConta.get(accountId) ?? 0;
  const decorrido = agora.getTime() - ultima;
  if (decorrido < RATE_LIMIT_MS) {
    const retryAfterMs = RATE_LIMIT_MS - decorrido;
    // Snapshot local sem GET — só para a UI não ficar vazia no 429.
    const accountQuick = await prisma.account.findUnique({
      where: { id: accountId },
      select: { status: true, trialExpiraEm: true },
    });
    if (!accountQuick) {
      return { ok: false, error: "Conta não encontrada.", retryAfterMs };
    }
    const subsQuick = await carregarSubscriptionsAcesso(accountId);
    const estadoQuick = estadoContaCanonico(
      {
        status: accountQuick.status,
        trialExpiraEm: accountQuick.trialExpiraEm,
      },
      subsQuick,
      agora,
    );
    return {
      ok: false,
      error: "Aguarde alguns segundos antes de atualizar de novo.",
      retryAfterMs,
      snapshot: montarSnapshot({
        estado: estadoQuick,
        subscriptions: subsQuick,
        agora,
      }),
    };
  }

  ultimaChecagemPorConta.set(accountId, agora.getTime());

  try {
    // 1) Mesma sync de provisório expirado que o painel / checkout/status.
    await sincronizarAcessosProvisoriosDaConta(accountId, agora);
    await sincronizarStatusAposPeriodoPago(accountId, agora);

    const account = await prisma.account.findUnique({
      where: { id: accountId },
      select: { status: true, trialExpiraEm: true },
    });
    if (!account) {
      return { ok: false, error: "Conta não encontrada." };
    }

    let subscriptions = await carregarSubscriptionsAcesso(accountId);
    // Identifica a subscription do foco — nunca o modo/estado (canônico).
    const estadoAntes = estadoContaCanonico(
      { status: account.status, trialExpiraEm: account.trialExpiraEm },
      subscriptions,
      agora,
    );
    const subFoco = assinaturaParaEstadoCanonico(
      estadoAntes.estado,
      subscriptions,
      agora,
    );

    // 2) Reusa a reconciliação GET do processo aberto (claim / PENDENTE).
    //    Passa IDs da assinatura vigente para cobrir RECUSADO já encerrado
    //    e tentativas sem claim ABERTO.
    //    Se não há viva (já CANCELADA por recusa), usa a última tentativa
    //    da timeline para ainda poder consultar o MP.
    const subTimelineAntes =
      encontrarUltimaTentativaPagamentoParaTimeline(subscriptions);
    const focoReconciliar = subFoco ?? subTimelineAntes;
    const resolvido = await resolverProcessoAbertoComMp(
      accountId,
      focoReconciliar
        ? {
            subscriptionId: focoReconciliar.id,
            paymentId: focoReconciliar.mpPaymentId,
            preapprovalId: focoReconciliar.mpPreapprovalId,
          }
        : undefined,
    );

    // Relê após mutações do GET.
    subscriptions = await carregarSubscriptionsAcesso(accountId);
    let estado = estadoContaCanonico(
      { status: account.status, trialExpiraEm: account.trialExpiraEm },
      subscriptions,
      agora,
    );

    // DECISÃO 3 — igual ao painel / checkout/status (não é webhook).
    if (estado.estado === "RECUSADO") {
      const cancelou = await cancelarPreapprovalOrfaoSeRecusado({
        accountId,
        subscriptions,
      });
      if (cancelou) {
        subscriptions = await carregarSubscriptionsAcesso(accountId);
        estado = estadoContaCanonico(
          { status: account.status, trialExpiraEm: account.trialExpiraEm },
          subscriptions,
          agora,
        );
      }
    }

    // Account.status pode ter mudado na ativação — realinha.
    await sincronizarStatusAposPeriodoPago(accountId, agora);
    const accountFresh = await prisma.account.findUnique({
      where: { id: accountId },
      select: { status: true, trialExpiraEm: true },
    });
    if (accountFresh) {
      subscriptions = await carregarSubscriptionsAcesso(accountId);
      estado = estadoContaCanonico(
        {
          status: accountFresh.status,
          trialExpiraEm: accountFresh.trialExpiraEm,
        },
        subscriptions,
        agora,
      );
    }

    const snapshot = montarSnapshot({
      estado,
      subscriptions,
      agora,
    });

    return {
      ok: true,
      snapshot,
      outcome: resolvido.outcome,
    };
  } catch (err) {
    console.error("[reconciliar-manual] falha", { accountId, err });
    return {
      ok: false,
      error:
        "Não foi possível consultar o Mercado Pago agora. Tente novamente em instantes.",
    };
  }
}
