/**
 * Persistência durável + claim atômico de eventos de webhook MP.
 * Idempotência e concorrência no banco (unique + update condicional).
 */

import {
  WebhookEventoStatus,
  type WebhookEventoMp,
  type Prisma,
} from "@/generated/prisma/client";
import { logErro, logInfo, mensagemErroSegura } from "@/lib/log-estruturado";
import { prisma } from "@/lib/prisma";

export type PayloadWebhookMp = {
  id?: string | number;
  type?: string;
  topic?: string;
  action?: string;
  data?: { id?: string | number };
  live_mode?: boolean;
  api_version?: string;
  date_created?: string;
  user_id?: string | number;
  application_id?: string | number;
};

function isUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  return (err as { code?: string }).code === "P2002";
}

/** Remove campos sensíveis antes de persistir o payload. */
export function sanitizarPayloadWebhook(
  payload: Record<string, unknown>,
): Prisma.InputJsonValue {
  const clone: Record<string, unknown> = { ...payload };
  delete clone.card;
  delete clone.token;
  delete clone.password;
  delete clone.senha;
  // Nunca gravar headers de assinatura no payload.
  delete clone["x-signature"];
  delete clone.authorization;
  return clone as Prisma.InputJsonValue;
}

/**
 * Chave única do evento:
 * - notificação com id → notif:{id}
 * - senão → {tipo}:{resourceId}:{action|ipn}
 */
export function montarChaveEventoWebhook(opts: {
  notificacaoId?: string | number | null;
  tipo: string;
  resourceId: string;
  action?: string | null;
}): string {
  if (opts.notificacaoId != null && String(opts.notificacaoId).trim()) {
    return `notif:${String(opts.notificacaoId).trim()}`;
  }
  const action = (opts.action ?? "ipn").trim() || "ipn";
  return `${opts.tipo}:${opts.resourceId}:${action}`;
}

export type RegistrarEventoResult =
  | {
      kind: "novo" | "reabrir";
      evento: WebhookEventoMp;
    }
  | {
      kind: "ja_processado" | "em_processamento";
      evento: WebhookEventoMp;
    };

/**
 * Persiste o evento ANTES do processamento.
 * Se a chave já existe:
 * - PROCESSADO → não reprocessa
 * - PROCESSANDO → deixa o outro worker
 * - FALHOU / RECEBIDO → reabre para claim
 */
export async function registrarEventoWebhookMp(opts: {
  chaveEvento: string;
  tipo: string;
  resourceId: string;
  payload: Prisma.InputJsonValue;
}): Promise<RegistrarEventoResult> {
  try {
    const evento = await prisma.webhookEventoMp.create({
      data: {
        chaveEvento: opts.chaveEvento,
        tipo: opts.tipo,
        resourceId: opts.resourceId,
        payload: opts.payload,
        status: WebhookEventoStatus.RECEBIDO,
        tentativas: 0,
      },
    });
    logInfo("mp.webhook.evento_recebido", {
      eventoId: evento.id,
      chaveEvento: opts.chaveEvento,
      tipo: opts.tipo,
      resourceId: opts.resourceId,
    });
    return { kind: "novo", evento };
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;

    const existente = await prisma.webhookEventoMp.findUnique({
      where: { chaveEvento: opts.chaveEvento },
    });
    if (!existente) throw err;

    if (existente.status === WebhookEventoStatus.PROCESSADO) {
      logInfo("mp.webhook.evento_ja_processado", {
        eventoId: existente.id,
        chaveEvento: opts.chaveEvento,
        tipo: opts.tipo,
        resourceId: opts.resourceId,
      });
      return { kind: "ja_processado", evento: existente };
    }

    if (existente.status === WebhookEventoStatus.PROCESSANDO) {
      logInfo("mp.webhook.evento_em_processamento", {
        eventoId: existente.id,
        chaveEvento: opts.chaveEvento,
      });
      return { kind: "em_processamento", evento: existente };
    }

    // RECEBIDO ou FALHOU — mantém para claim/retry.
    logInfo("mp.webhook.evento_reabrir", {
      eventoId: existente.id,
      chaveEvento: opts.chaveEvento,
      statusAnterior: existente.status,
    });
    return { kind: "reabrir", evento: existente };
  }
}

/**
 * Claim atômico: só um worker passa RECEBIDO/FALHOU → PROCESSANDO.
 * Retorna null se outro worker já reivindicou ou já está PROCESSADO.
 */
export async function reivindicarEventoWebhookMp(
  eventoId: string,
): Promise<WebhookEventoMp | null> {
  const agora = new Date();
  const resultado = await prisma.webhookEventoMp.updateMany({
    where: {
      id: eventoId,
      status: {
        in: [WebhookEventoStatus.RECEBIDO, WebhookEventoStatus.FALHOU],
      },
    },
    data: {
      status: WebhookEventoStatus.PROCESSANDO,
      tentativas: { increment: 1 },
      erro: null,
      atualizadoEm: agora,
    },
  });

  if (resultado.count === 0) {
    return null;
  }

  return prisma.webhookEventoMp.findUnique({ where: { id: eventoId } });
}

export async function marcarEventoProcessado(
  eventoId: string,
): Promise<WebhookEventoMp> {
  return prisma.webhookEventoMp.update({
    where: { id: eventoId },
    data: {
      status: WebhookEventoStatus.PROCESSADO,
      processadoEm: new Date(),
      erro: null,
    },
  });
}

export async function marcarEventoFalhou(
  eventoId: string,
  erro: unknown,
): Promise<WebhookEventoMp> {
  const msg = mensagemErroSegura(erro);
  logErro("mp.webhook.evento_falhou", {
    eventoId,
    erro: msg,
  });
  return prisma.webhookEventoMp.update({
    where: { id: eventoId },
    data: {
      status: WebhookEventoStatus.FALHOU,
      erro: msg,
    },
  });
}

/**
 * Processa um evento já registrado: claim → handler → PROCESSADO/FALHOU.
 * Idempotente sob concorrência (só o claim vencedor executa o handler).
 */
export async function processarEventoWebhookRegistrado(
  evento: WebhookEventoMp,
  handler: (tipo: string, resourceId: string) => Promise<void>,
): Promise<{
  status: "PROCESSADO" | "FALHOU" | "IGNORADO";
  evento: WebhookEventoMp;
}> {
  const claim = await reivindicarEventoWebhookMp(evento.id);
  if (!claim) {
    const atual = await prisma.webhookEventoMp.findUniqueOrThrow({
      where: { id: evento.id },
    });
    return {
      status:
        atual.status === WebhookEventoStatus.PROCESSADO
          ? "PROCESSADO"
          : "IGNORADO",
      evento: atual,
    };
  }

  try {
    await handler(claim.tipo, claim.resourceId);
    const processado = await marcarEventoProcessado(claim.id);
    logInfo("mp.webhook.evento_processado", {
      eventoId: processado.id,
      chaveEvento: processado.chaveEvento,
      tipo: processado.tipo,
      resourceId: processado.resourceId,
      tentativas: processado.tentativas,
    });
    return { status: "PROCESSADO", evento: processado };
  } catch (err) {
    const falhou = await marcarEventoFalhou(claim.id, err);
    return { status: "FALHOU", evento: falhou };
  }
}

export async function listarEventosWebhookFalhos(limit = 100) {
  return prisma.webhookEventoMp.findMany({
    where: { status: WebhookEventoStatus.FALHOU },
    orderBy: { atualizadoEm: "asc" },
    take: limit,
  });
}
