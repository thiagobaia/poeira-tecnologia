/**
 * Server-only: cancelar / reverter cancelamento de pacote avulso.
 * Nunca importar em Client Components.
 */

import { SubscriptionStatus } from "@/generated/prisma/client";
import { sincronizarValorRecorrentePacotes } from "@/lib/pacotes-compra-server";
import { prisma } from "@/lib/prisma";

export type CancelarPacoteResultado =
  | {
      ok: true;
      nome: string;
      dataRenovacao: string | null;
      totalMensal: number;
      quantidadeCancelada: number;
      quantidadeRestante: number;
      cancelamentoTotal: boolean;
    }
  | { ok: false; error: string; status: number };

export type ReverterCancelamentoPacoteResultado =
  | {
      ok: true;
      nome: string;
      totalMensal: number;
    }
  | { ok: false; error: string; status: number };

async function carregarAssinaturaAtiva(accountId: string) {
  return prisma.subscription.findFirst({
    where: { accountId, status: SubscriptionStatus.ATIVA },
    orderBy: { criadaEm: "desc" },
    select: {
      id: true,
      mpPreapprovalId: true,
      metodoPagamento: true,
      proximaCobranca: true,
      renovaEm: true,
      plan: { select: { nome: true } },
    },
  });
}

function dataRenovacaoIso(
  sub: { proximaCobranca: Date | null; renovaEm: Date | null } | null,
): string | null {
  const d = sub?.proximaCobranca ?? sub?.renovaEm ?? null;
  return d ? d.toISOString() : null;
}

/**
 * Agenda cancelamento (total ou parcial por quantidade) na próxima renovação.
 * Acesso continua; valor recorrente já exclui as unidades canceladas.
 *
 * `quantidade` omitida ou >= unidades cobráveis → cancelamento total do pacote.
 */
export async function cancelarPacoteDashboard(opts: {
  accountId: string;
  accountPacoteId: string;
  /** Unidades a cancelar agora (parcial). Omitir = cancelar tudo. */
  quantidade?: number;
}): Promise<CancelarPacoteResultado> {
  const vinculo = await prisma.accountPacote.findFirst({
    where: {
      id: opts.accountPacoteId,
      accountId: opts.accountId,
      ativo: true,
      suspensoPorPlano: false,
    },
    include: { pacote: { select: { nome: true, ativo: true } } },
  });

  if (!vinculo || !vinculo.pacote.ativo) {
    return { ok: false, error: "Pacote ativo não encontrado.", status: 404 };
  }

  if (vinculo.cancelamentoAgendadoEm) {
    return {
      ok: false,
      error: "Cancelamento já agendado para este pacote.",
      status: 400,
    };
  }

  const quantidadeAtual = Math.max(1, vinculo.quantidade);
  const jaAgendada = Math.max(0, vinculo.quantidadeCancelamentoAgendada ?? 0);
  const cancelaveis = Math.max(0, quantidadeAtual - jaAgendada);

  if (cancelaveis <= 0) {
    return {
      ok: false,
      error: "Não há unidades disponíveis para cancelar.",
      status: 400,
    };
  }

  const qtdSolicitada =
    opts.quantidade == null
      ? cancelaveis
      : Math.floor(Number(opts.quantidade));

  if (!Number.isFinite(qtdSolicitada) || qtdSolicitada < 1) {
    return {
      ok: false,
      error: "Informe quantas unidades deseja cancelar.",
      status: 400,
    };
  }

  if (qtdSolicitada > cancelaveis) {
    return {
      ok: false,
      error: `Você só pode cancelar até ${cancelaveis} unidade(s).`,
      status: 400,
    };
  }

  const sub = await carregarAssinaturaAtiva(opts.accountId);
  if (!sub) {
    return {
      ok: false,
      error: "Nenhuma assinatura ativa para cancelar o pacote.",
      status: 400,
    };
  }

  const novaAgendada = jaAgendada + qtdSolicitada;
  const cancelamentoTotal = novaAgendada >= quantidadeAtual;
  const quantidadeRestante = Math.max(0, quantidadeAtual - novaAgendada);

  if (cancelamentoTotal) {
    await prisma.accountPacote.update({
      where: { id: vinculo.id },
      data: {
        cancelamentoAgendadoEm: new Date(),
        quantidadeCancelamentoAgendada: null,
      },
    });
  } else {
    await prisma.accountPacote.update({
      where: { id: vinculo.id },
      data: { quantidadeCancelamentoAgendada: novaAgendada },
    });
  }

  const totalMensal = await sincronizarValorRecorrentePacotes({
    accountId: opts.accountId,
    subscriptionId: sub.id,
    mpPreapprovalId: sub.mpPreapprovalId,
    metodoPagamento: sub.metodoPagamento,
    planoNome: sub.plan.nome,
  });

  console.log("[pacotes] cancelamento agendado", {
    accountId: opts.accountId,
    accountPacoteId: vinculo.id,
    pacote: vinculo.pacote.nome,
    quantidadeCancelada: qtdSolicitada,
    quantidadeRestante,
    cancelamentoTotal,
    metodo: sub.metodoPagamento,
    totalMensal,
  });

  return {
    ok: true,
    nome: vinculo.pacote.nome,
    dataRenovacao: dataRenovacaoIso(sub),
    totalMensal,
    quantidadeCancelada: qtdSolicitada,
    quantidadeRestante,
    cancelamentoTotal,
  };
}

/** Remove cancelamento agendado (total ou parcial) e restaura valor recorrente. */
export async function reverterCancelamentoPacoteDashboard(opts: {
  accountId: string;
  accountPacoteId: string;
}): Promise<ReverterCancelamentoPacoteResultado> {
  const vinculo = await prisma.accountPacote.findFirst({
    where: {
      id: opts.accountPacoteId,
      accountId: opts.accountId,
      ativo: true,
      suspensoPorPlano: false,
    },
    include: { pacote: { select: { nome: true, ativo: true } } },
  });

  if (!vinculo || !vinculo.pacote.ativo) {
    return { ok: false, error: "Pacote ativo não encontrado.", status: 404 };
  }

  const temTotal = Boolean(vinculo.cancelamentoAgendadoEm);
  const temParcial = (vinculo.quantidadeCancelamentoAgendada ?? 0) > 0;

  if (!temTotal && !temParcial) {
    return {
      ok: false,
      error: "Este pacote não tem cancelamento agendado.",
      status: 400,
    };
  }

  const sub = await carregarAssinaturaAtiva(opts.accountId);
  if (!sub) {
    return {
      ok: false,
      error: "Nenhuma assinatura ativa para reativar o pacote.",
      status: 400,
    };
  }

  await prisma.accountPacote.update({
    where: { id: vinculo.id },
    data: {
      cancelamentoAgendadoEm: null,
      quantidadeCancelamentoAgendada: null,
    },
  });

  const totalMensal = await sincronizarValorRecorrentePacotes({
    accountId: opts.accountId,
    subscriptionId: sub.id,
    mpPreapprovalId: sub.mpPreapprovalId,
    metodoPagamento: sub.metodoPagamento,
    planoNome: sub.plan.nome,
  });

  console.log("[pacotes] cancelamento revertido", {
    accountId: opts.accountId,
    accountPacoteId: vinculo.id,
    pacote: vinculo.pacote.nome,
    totalMensal,
  });

  return {
    ok: true,
    nome: vinculo.pacote.nome,
    totalMensal,
  };
}
