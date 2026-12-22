/**
 * Webhook Mercado Pago — durável e idempotente.
 *
 * Fluxo: receber → validar assinatura → persistir → processar → PROCESSADO|FALHOU.
 * Sem after() solto: o evento fica no banco antes de qualquer efeito financeiro.
 */

import { logErro, logInfo, logWarn } from "@/lib/log-estruturado";
import { validarAssinaturaWebhookMp } from "@/lib/mp-webhook-assinatura";
import {
  montarChaveEventoWebhook,
  processarEventoWebhookRegistrado,
  registrarEventoWebhookMp,
  sanitizarPayloadWebhook,
  type PayloadWebhookMp,
} from "@/lib/mp-webhook-evento";
import { processarNotificacaoWebhookMp } from "@/lib/mp-webhook-processar";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    // IPN antigo: ?id=&topic=  |  Webhook novo: body { type, data: { id } }
    // Nunca usar status do payload — só o id para consultar o recurso.
    let body: PayloadWebhookMp = {};
    try {
      body = (await request.json()) as PayloadWebhookMp;
    } catch {
      // body vazio — IPN só com querystring
    }

    const resourceIdRaw =
      body.data?.id ??
      url.searchParams.get("data.id") ??
      url.searchParams.get("id");
    const typeRaw =
      body.type ??
      body.topic ??
      url.searchParams.get("type") ??
      url.searchParams.get("topic");

    if (!resourceIdRaw || !typeRaw) {
      logInfo("mp.webhook.ignorado_sem_recurso");
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    const resourceId = String(resourceIdRaw);
    const tipo = String(typeRaw);

    const dataIdParaAssinatura =
      url.searchParams.get("data.id") ?? resourceId;

    const assinatura = validarAssinaturaWebhookMp({
      xSignature: request.headers.get("x-signature"),
      xRequestId: request.headers.get("x-request-id"),
      dataId: dataIdParaAssinatura,
    });

    if (!assinatura.ok) {
      logWarn("mp.webhook.assinatura_rejeitada", {
        motivo: assinatura.motivo,
        tipo,
        resourceId,
      });
      return NextResponse.json(
        { ok: false, error: "Assinatura inválida" },
        { status: 401 },
      );
    }

    const chaveEvento = montarChaveEventoWebhook({
      notificacaoId: body.id,
      tipo,
      resourceId,
      action: body.action,
    });

    const payload = sanitizarPayloadWebhook({
      ...body,
      _query: {
        id: url.searchParams.get("id"),
        "data.id": url.searchParams.get("data.id"),
        type: url.searchParams.get("type"),
        topic: url.searchParams.get("topic"),
      },
    });

    const registrado = await registrarEventoWebhookMp({
      chaveEvento,
      tipo,
      resourceId,
      payload,
    });

    if (
      registrado.kind === "ja_processado" ||
      registrado.kind === "em_processamento"
    ) {
      return NextResponse.json({ ok: true, status: registrado.kind }, { status: 200 });
    }

    const resultado = await processarEventoWebhookRegistrado(
      registrado.evento,
      processarNotificacaoWebhookMp,
    );

    // Sempre 200 após persistir: MP não deve reenviar storm;
    // FALHOU fica no banco para retry administrativo.
    return NextResponse.json(
      { ok: true, status: resultado.status },
      { status: 200 },
    );
  } catch (error) {
    logErro("mp.webhook.erro_rota", {
      erro: error instanceof Error ? error.message : String(error),
    });
    // 200 para erros de parse/infra após tentativa — evita storm;
    // se nem persistiu, o retry do MP ainda ajuda.
    return NextResponse.json({ ok: true }, { status: 200 });
  }
}
