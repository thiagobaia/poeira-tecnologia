/**
 * Claim durável por accountId — no máximo UM processo financeiro ABERTO.
 *
 * Aquisição atômica via índice parcial único no Postgres.
 * NÃO manter transação Prisma aberta durante HTTP ao Mercado Pago.
 */

import {
  FinancialProcessStatus,
  FinancialProcessTipo,
  SubscriptionStatus,
  type FinancialProcessClaim,
} from "@/generated/prisma/client";
import {
  MSG_PROCESSO_FINANCEIRO_ABERTO,
  PROCESSO_FINANCEIRO_ABERTO,
} from "@/lib/processo-financeiro/constants";
import type { ProcessoAbertoInfo } from "@/lib/processo-financeiro/estado-aberto";
import {
  mpStatusEncerrado,
  pendenteReutilizavel,
  processoAindaAberto,
  recyclingBloqueiaNovoProcesso,
} from "@/lib/processo-financeiro/rules";
import { prisma } from "@/lib/prisma";

export {
  MSG_PROCESSO_FINANCEIRO_ABERTO,
  PROCESSO_FINANCEIRO_ABERTO,
} from "@/lib/processo-financeiro/constants";

export class ProcessoFinanceiroAbertoError extends Error {
  readonly code = PROCESSO_FINANCEIRO_ABERTO;
  readonly status = 409;
  readonly claim: FinancialProcessClaim | null;
  readonly existing?: {
    preferenceId?: string | null;
    subscriptionId?: string | null;
    paymentId?: string | null;
    preapprovalId?: string | null;
  };
  processo?: ProcessoAbertoInfo;

  constructor(
    claim: FinancialProcessClaim | null,
    existing?: ProcessoFinanceiroAbertoError["existing"],
    processo?: ProcessoAbertoInfo,
  ) {
    super(processo?.mensagem ?? MSG_PROCESSO_FINANCEIRO_ABERTO);
    this.name = "ProcessoFinanceiroAbertoError";
    this.claim = claim;
    this.existing = existing;
    this.processo = processo;
  }

  toJSON() {
    const mensagem = this.processo?.mensagem ?? MSG_PROCESSO_FINANCEIRO_ABERTO;
    return {
      error: mensagem,
      code: PROCESSO_FINANCEIRO_ABERTO,
      ...(this.processo ? { processo: this.processo } : {}),
      ...(this.existing?.preferenceId
        ? { preferenceId: this.existing.preferenceId }
        : {}),
      ...(this.existing?.subscriptionId
        ? { subscriptionId: this.existing.subscriptionId }
        : {}),
      ...(this.existing?.paymentId
        ? { paymentId: this.existing.paymentId }
        : {}),
      ...(this.existing?.preapprovalId
        ? { preapprovalId: this.existing.preapprovalId }
        : {}),
    };
  }
}

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; meta?: { target?: string | string[] } };
  return e.code === "P2002";
}

async function buscarClaimAberto(
  accountId: string,
): Promise<FinancialProcessClaim | null> {
  return prisma.financialProcessClaim.findFirst({
    where: { accountId, status: FinancialProcessStatus.ABERTO },
  });
}

/**
 * Reconcilia claim aberto com o estado local (subscription).
 * Timeout NÃO libera sozinho — se ainda PENDENTE / recycling, mantém.
 * Se subscription já ATIVA / CANCELADA / recusada, encerra o claim.
 */
export async function reconciliarClaimAberto(
  accountId: string,
): Promise<FinancialProcessClaim | null> {
  const claim = await buscarClaimAberto(accountId);
  if (!claim) return null;

  let sub = claim.subscriptionId
    ? await prisma.subscription.findUnique({
        where: { id: claim.subscriptionId },
        select: {
          id: true,
          status: true,
          mpStatus: true,
          mpPreferenceId: true,
          mpPaymentId: true,
          mpPreapprovalId: true,
        },
      })
    : null;

  if (!sub) {
    sub = await prisma.subscription.findFirst({
      where: { accountId, status: SubscriptionStatus.PENDENTE },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        status: true,
        mpStatus: true,
        mpPreferenceId: true,
        mpPaymentId: true,
        mpPreapprovalId: true,
      },
    });
  }

  if (!sub) {
    // Sem subscription vinculada e sem PENDENTE → encerra claim órfão.
    return encerrarClaim(claim.id, FinancialProcessStatus.CANCELADO);
  }

  const aindaAberto = processoAindaAberto({
    subscriptionStatus: sub.status,
    mpStatus: sub.mpStatus,
    mpPreferenceId: sub.mpPreferenceId,
    mpPaymentId: sub.mpPaymentId,
    mpPreapprovalId: sub.mpPreapprovalId,
    claimStatus: FinancialProcessStatus.ABERTO,
  });

  if (aindaAberto) {
    // Atualiza IDs no claim se a subscription avançou.
    if (
      sub.mpPreferenceId !== claim.mpPreferenceId ||
      sub.mpPaymentId !== claim.mpPaymentId ||
      sub.mpPreapprovalId !== claim.mpPreapprovalId ||
      sub.id !== claim.subscriptionId
    ) {
      return prisma.financialProcessClaim.update({
        where: { id: claim.id },
        data: {
          subscriptionId: sub.id,
          mpPreferenceId: sub.mpPreferenceId,
          mpPaymentId: sub.mpPaymentId,
          mpPreapprovalId: sub.mpPreapprovalId,
        },
      });
    }
    return claim;
  }

  const statusFinal =
    sub.status === SubscriptionStatus.ATIVA
      ? FinancialProcessStatus.CONCLUIDO
      : mpStatusEncerrado(sub.mpStatus)
        ? FinancialProcessStatus.FALHOU
        : FinancialProcessStatus.CANCELADO;

  return encerrarClaim(claim.id, statusFinal, {
    mpPreferenceId: sub.mpPreferenceId,
    mpPaymentId: sub.mpPaymentId,
    mpPreapprovalId: sub.mpPreapprovalId,
    subscriptionId: sub.id,
  });
}

export async function encerrarClaim(
  claimId: string,
  status:
    | typeof FinancialProcessStatus.CONCLUIDO
    | typeof FinancialProcessStatus.FALHOU
    | typeof FinancialProcessStatus.CANCELADO,
  ids?: {
    subscriptionId?: string | null;
    mpPreferenceId?: string | null;
    mpPaymentId?: string | null;
    mpPreapprovalId?: string | null;
  },
): Promise<FinancialProcessClaim> {
  return prisma.financialProcessClaim.update({
    where: { id: claimId },
    data: {
      status,
      encerradoEm: new Date(),
      ...(ids?.subscriptionId !== undefined
        ? { subscriptionId: ids.subscriptionId }
        : {}),
      ...(ids?.mpPreferenceId !== undefined
        ? { mpPreferenceId: ids.mpPreferenceId }
        : {}),
      ...(ids?.mpPaymentId !== undefined
        ? { mpPaymentId: ids.mpPaymentId }
        : {}),
      ...(ids?.mpPreapprovalId !== undefined
        ? { mpPreapprovalId: ids.mpPreapprovalId }
        : {}),
    },
  });
}

export async function atualizarClaimIds(
  claimId: string,
  data: {
    tipo?: FinancialProcessTipo;
    subscriptionId?: string | null;
    mpPreferenceId?: string | null;
    mpPaymentId?: string | null;
    mpPreapprovalId?: string | null;
  },
): Promise<FinancialProcessClaim> {
  return prisma.financialProcessClaim.update({
    where: { id: claimId },
    data,
  });
}

export type AdquirirClaimResult =
  | { acquired: true; claim: FinancialProcessClaim; reused: false }
  | { acquired: true; claim: FinancialProcessClaim; reused: true }
  | {
      acquired: false;
      conflict: true;
      claim: FinancialProcessClaim | null;
      existing: ProcessoFinanceiroAbertoError["existing"];
    };

/**
 * operationKey estável (`pref:accountId`) fica @@unique para sempre após o 1º claim.
 * Aceita a chave base ou sufixos de nova tentativa (`pref:accountId:…`).
 */
function mesmaFamiliaOperacao(
  existente: string,
  solicitada: string,
): boolean {
  return (
    existente === solicitada || existente.startsWith(`${solicitada}:`)
  );
}

/** Nova chave quando a base já está queimada em claim encerrado. */
function novaChaveOperacao(operationKey: string): string {
  return `${operationKey}:${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Insert ABERTO. Se `operationKey` estiver queimada (unique) e não houver
 * claim aberto, recria com sufixo — sem isso o checkout trava para sempre
 * após a 1ª tentativa encerrada.
 */
async function criarClaimAbertoOuRecuperar(opts: {
  accountId: string;
  tipo: FinancialProcessTipo;
  operationKey: string;
  subscriptionId?: string | null;
  mpPreferenceId?: string | null;
  mpPaymentId?: string | null;
  mpPreapprovalId?: string | null;
}): Promise<
  | { ok: true; claim: FinancialProcessClaim; reused: boolean }
  | {
      ok: false;
      claim: FinancialProcessClaim | null;
      existing: ProcessoFinanceiroAbertoError["existing"];
    }
> {
  const dataBase = {
    accountId: opts.accountId,
    tipo: opts.tipo,
    operationKey: opts.operationKey,
    status: FinancialProcessStatus.ABERTO,
    ...(opts.subscriptionId ? { subscriptionId: opts.subscriptionId } : {}),
    ...(opts.mpPreferenceId != null
      ? { mpPreferenceId: opts.mpPreferenceId }
      : {}),
    ...(opts.mpPaymentId != null ? { mpPaymentId: opts.mpPaymentId } : {}),
    ...(opts.mpPreapprovalId != null
      ? { mpPreapprovalId: opts.mpPreapprovalId }
      : {}),
  };

  try {
    const claim = await prisma.financialProcessClaim.create({
      data: dataBase,
    });
    return { ok: true, claim, reused: false };
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;

    const race = await buscarClaimAberto(opts.accountId);
    if (race && mesmaFamiliaOperacao(race.operationKey, opts.operationKey)) {
      return { ok: true, claim: race, reused: true };
    }
    if (race) {
      return {
        ok: false,
        claim: race,
        existing: {
          preferenceId: race.mpPreferenceId,
          subscriptionId: race.subscriptionId,
          paymentId: race.mpPaymentId,
          preapprovalId: race.mpPreapprovalId,
        },
      };
    }

    // Unique em operationKey de claim ENCERRADO — nova tentativa.
    try {
      const claim = await prisma.financialProcessClaim.create({
        data: {
          ...dataBase,
          operationKey: novaChaveOperacao(opts.operationKey),
        },
      });
      return { ok: true, claim, reused: false };
    } catch (err2) {
      if (!isUniqueViolation(err2)) throw err2;
      const race2 = await buscarClaimAberto(opts.accountId);
      if (
        race2 &&
        mesmaFamiliaOperacao(race2.operationKey, opts.operationKey)
      ) {
        return { ok: true, claim: race2, reused: true };
      }
      return {
        ok: false,
        claim: race2,
        existing: {
          preferenceId: race2?.mpPreferenceId,
          subscriptionId: race2?.subscriptionId,
          paymentId: race2?.mpPaymentId,
          preapprovalId: race2?.mpPreapprovalId,
        },
      };
    }
  }
}

/**
 * Adquire claim atomicamente para a conta.
 * - Mesma operationKey (ou família) + claim aberto → reutiliza (idempotente).
 * - Outro processo aberto (após reconciliar) → conflict.
 * - Recycling → conflict (não libera).
 * - operationKey queimada em claim encerrado → nova chave (não trava checkout).
 */
export async function adquirirClaim({
  accountId,
  tipo,
  operationKey,
  subscriptionId,
}: {
  accountId: string;
  tipo: FinancialProcessTipo;
  operationKey: string;
  subscriptionId?: string;
}): Promise<AdquirirClaimResult> {
  // 1. Reconcilia claim stale (ATIVA/CANCELADA/recusa) sem liberar timeout cego.
  let aberto = await reconciliarClaimAberto(accountId);

  // 1b. Claim ABERTO → GET no MP. Terminal libera na hora; sem recurso no MP
  // só após limiar de idade. Vivo (pending/recycling/…) mantém bloqueio.
  if (aberto) {
    const { reconciliarClaimOrfaoSeElegivel } = await import(
      "@/lib/processo-financeiro/reconciliar-aberto-mp"
    );
    const liberado = await reconciliarClaimOrfaoSeElegivel(accountId);
    if (liberado) {
      aberto = await buscarClaimAberto(accountId);
    }
  }

  // 2. Recycling / PENDENTE em voo sem claim → bloqueia ou anexa.
  const pendente = await prisma.subscription.findFirst({
    where: { accountId, status: SubscriptionStatus.PENDENTE },
    orderBy: { criadaEm: "desc" },
    select: {
      id: true,
      status: true,
      mpStatus: true,
      mpPreferenceId: true,
      mpPaymentId: true,
      mpPreapprovalId: true,
    },
  });

  if (pendente && recyclingBloqueiaNovoProcesso(pendente.mpStatus)) {
    if (!aberto) {
      // Garante claim representando o recycling.
      try {
        aberto = await prisma.financialProcessClaim.create({
          data: {
            accountId,
            tipo: FinancialProcessTipo.PREAPPROVAL,
            operationKey: `recycling:${accountId}:${pendente.id}`,
            subscriptionId: pendente.id,
            mpPreferenceId: pendente.mpPreferenceId,
            mpPaymentId: pendente.mpPaymentId,
            mpPreapprovalId: pendente.mpPreapprovalId,
            status: FinancialProcessStatus.ABERTO,
          },
        });
      } catch (err) {
        if (!isUniqueViolation(err)) throw err;
        aberto = await buscarClaimAberto(accountId);
      }
    }
    return {
      acquired: false,
      conflict: true,
      claim: aberto,
      existing: {
        preferenceId: pendente.mpPreferenceId,
        subscriptionId: pendente.id,
        paymentId: pendente.mpPaymentId,
        preapprovalId: pendente.mpPreapprovalId,
      },
    };
  }

  if (aberto) {
    if (mesmaFamiliaOperacao(aberto.operationKey, operationKey)) {
      return { acquired: true, claim: aberto, reused: true };
    }

    // Claim aberto de outro tipo/chave: se PENDENTE reutilizável e o caller
    // está no mesmo fluxo de checkout, trata como conflito com dados existentes.
    return {
      acquired: false,
      conflict: true,
      claim: aberto,
      existing: {
        preferenceId: aberto.mpPreferenceId ?? pendente?.mpPreferenceId,
        subscriptionId: aberto.subscriptionId ?? pendente?.id,
        paymentId: aberto.mpPaymentId ?? pendente?.mpPaymentId,
        preapprovalId: aberto.mpPreapprovalId ?? pendente?.mpPreapprovalId,
      },
    };
  }

  // 3. Sem claim aberto: PENDENTE reutilizável → cria claim anexado (reused).
  if (
    pendente &&
    pendenteReutilizavel({
      subscriptionStatus: pendente.status,
      mpStatus: pendente.mpStatus,
      mpPreferenceId: pendente.mpPreferenceId,
      mpPaymentId: pendente.mpPaymentId,
      mpPreapprovalId: pendente.mpPreapprovalId,
    })
  ) {
    const criado = await criarClaimAbertoOuRecuperar({
      accountId,
      tipo,
      operationKey,
      subscriptionId: pendente.id,
      mpPreferenceId: pendente.mpPreferenceId,
      mpPaymentId: pendente.mpPaymentId,
      mpPreapprovalId: pendente.mpPreapprovalId,
    });
    if (!criado.ok) {
      return {
        acquired: false,
        conflict: true,
        claim: criado.claim,
        existing: {
          preferenceId:
            criado.existing?.preferenceId ?? pendente.mpPreferenceId,
          subscriptionId: criado.existing?.subscriptionId ?? pendente.id,
          paymentId: criado.existing?.paymentId ?? pendente.mpPaymentId,
          preapprovalId:
            criado.existing?.preapprovalId ?? pendente.mpPreapprovalId,
        },
      };
    }
    return { acquired: true, claim: criado.claim, reused: true };
  }

  // 4. Insert atômico — índice parcial garante 1 ABERTO por conta.
  const criado = await criarClaimAbertoOuRecuperar({
    accountId,
    tipo,
    operationKey,
    subscriptionId,
  });
  if (!criado.ok) {
    return {
      acquired: false,
      conflict: true,
      claim: criado.claim,
      existing: criado.existing,
    };
  }
  return {
    acquired: true,
    claim: criado.claim,
    reused: criado.reused,
  };
}

/** Anexa ao claim aberto existente (ex.: payment após preference). */
export async function anexarAoClaimAberto({
  accountId,
  tipo,
  subscriptionId,
  mpPreferenceId,
  mpPaymentId,
  mpPreapprovalId,
}: {
  accountId: string;
  tipo: FinancialProcessTipo;
  subscriptionId?: string;
  mpPreferenceId?: string | null;
  mpPaymentId?: string | null;
  mpPreapprovalId?: string | null;
}): Promise<FinancialProcessClaim | null> {
  let aberto = await buscarClaimAberto(accountId);
  if (!aberto) return null;

  // Reconcilia via GET; se terminal/inexistente, não anexa (caller adquire novo).
  const { reconciliarClaimOrfaoSeElegivel } = await import(
    "@/lib/processo-financeiro/reconciliar-aberto-mp"
  );
  const liberado = await reconciliarClaimOrfaoSeElegivel(accountId);
  if (liberado) {
    aberto = await buscarClaimAberto(accountId);
    if (!aberto) return null;
  }

  return prisma.financialProcessClaim.update({
    where: { id: aberto.id },
    data: {
      tipo,
      ...(subscriptionId ? { subscriptionId } : {}),
      ...(mpPreferenceId !== undefined ? { mpPreferenceId } : {}),
      ...(mpPaymentId !== undefined ? { mpPaymentId } : {}),
      ...(mpPreapprovalId !== undefined ? { mpPreapprovalId } : {}),
    },
  });
}

/**
 * Resposta síncrona (sem GET no MP) — preferir `responderConflitoProcesso`
 * nas rotas de checkout para reconciliar o estado real.
 */
export function respostaConflitoProcesso(
  err: ProcessoFinanceiroAbertoError,
) {
  return {
    body: err.toJSON(),
    status: 409 as const,
  };
}

export type RespostaConflitoResolvido =
  | {
      kind: "conflito";
      body: ReturnType<ProcessoFinanceiroAbertoError["toJSON"]>;
      status: 409;
    }
  | {
      kind: "liberado";
      body: {
        code: "PROCESSO_ENCERRADO";
        liberado: true;
        error: string;
        processo: ProcessoAbertoInfo;
      };
      status: 200;
    }
  | {
      kind: "ativado";
      body: {
        code: "PROCESSO_ATIVADO";
        ativado: true;
        confirmado: true;
        paymentId: string;
        processo: ProcessoAbertoInfo;
      };
      status: 200;
    };

/**
 * Reconcilia o claim aberto via GET no MP e devolve 409 enriquecido,
 * ou 200 se o processo terminal liberou / ativou a conta.
 */
export async function responderConflitoProcesso(
  accountId: string,
  err: ProcessoFinanceiroAbertoError,
): Promise<RespostaConflitoResolvido> {
  const { resolverProcessoAbertoComMp } = await import(
    "@/lib/processo-financeiro/reconciliar-aberto-mp"
  );
  const resolvido = await resolverProcessoAbertoComMp(accountId, err.existing);

  if (resolvido.outcome === "ativado") {
    return {
      kind: "ativado",
      status: 200,
      body: {
        code: "PROCESSO_ATIVADO",
        ativado: true,
        confirmado: true,
        paymentId: resolvido.paymentId,
        processo: resolvido.processo,
      },
    };
  }

  if (
    resolvido.outcome === "liberado" ||
    resolvido.outcome === "sem_processo"
  ) {
    const processo =
      resolvido.outcome === "liberado"
        ? resolvido.processo
        : (err.processo ?? {
            estado: "cancelled" as const,
            mensagem:
              "A tentativa anterior foi encerrada. Você já pode iniciar uma nova tentativa.",
            desde: null,
            acoes: [],
            claimId: err.claim?.id ?? null,
            preferenceId: err.existing?.preferenceId ?? null,
            paymentId: err.existing?.paymentId ?? null,
            preapprovalId: err.existing?.preapprovalId ?? null,
            subscriptionId: err.existing?.subscriptionId ?? null,
          });
    return {
      kind: "liberado",
      status: 200,
      body: {
        code: "PROCESSO_ENCERRADO",
        liberado: true,
        error: processo.mensagem,
        processo,
      },
    };
  }

  err.processo = resolvido.processo;
  return {
    kind: "conflito",
    status: 409,
    body: err.toJSON(),
  };
}
