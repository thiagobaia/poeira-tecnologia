/**
 * Validação da assinatura secreta dos webhooks Mercado Pago (x-signature).
 * Docs: HMAC-SHA256 do manifesto id:;request-id:;ts:;
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import { logWarn } from "@/lib/log-estruturado";

export type ResultadoAssinaturaMp =
  | { ok: true; modo: "validado" | "dev_sem_segredo" | "teste_bypass" }
  | { ok: false; motivo: string };

function extrairTsEV1(xSignature: string): { ts: string; v1: string } | null {
  const partes = xSignature.split(",");
  let ts = "";
  let v1 = "";
  for (const parte of partes) {
    const [k, ...rest] = parte.trim().split("=");
    const v = rest.join("=").trim();
    if (k === "ts") ts = v;
    if (k === "v1") v1 = v;
  }
  if (!ts || !v1) return null;
  return { ts, v1 };
}

/**
 * Monta o manifesto conforme docs MP.
 * Omite pares cujo valor esteja ausente.
 */
export function montarManifestoAssinaturaMp(opts: {
  dataId?: string | null;
  requestId?: string | null;
  ts: string;
}): string {
  const partes: string[] = [];
  const dataId = opts.dataId?.trim();
  if (dataId) {
    partes.push(`id:${dataId.toLowerCase()}`);
  }
  const requestId = opts.requestId?.trim();
  if (requestId) {
    partes.push(`request-id:${requestId}`);
  }
  partes.push(`ts:${opts.ts}`);
  return `${partes.join(";")};`;
}

export function calcularAssinaturaMp(secret: string, manifesto: string): string {
  return createHmac("sha256", secret).update(manifesto).digest("hex");
}

function hashesIguais(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, "utf8");
    const bb = Buffer.from(b, "utf8");
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

/**
 * Em produção: exige MP_WEBHOOK_SECRET e assinatura válida.
 * Em development/test: sem segredo → aceita com log (controlado).
 * Bypass explícito: MP_WEBHOOK_SKIP_SIGNATURE=1 (nunca em produção).
 */
export function validarAssinaturaWebhookMp(opts: {
  xSignature: string | null | undefined;
  xRequestId: string | null | undefined;
  dataId: string | null | undefined;
  secret?: string | null;
  nodeEnv?: string | null;
  skipFlag?: string | null;
}): ResultadoAssinaturaMp {
  const nodeEnv = (opts.nodeEnv ?? process.env.NODE_ENV ?? "").toLowerCase();
  const secret =
    (opts.secret ?? process.env.MP_WEBHOOK_SECRET ?? "").trim() || null;
  const skip =
    (opts.skipFlag ?? process.env.MP_WEBHOOK_SKIP_SIGNATURE ?? "").trim() ===
    "1";

  if (skip) {
    if (nodeEnv === "production") {
      return { ok: false, motivo: "bypass_proibido_em_producao" };
    }
    logWarn("mp.webhook.assinatura_bypass", { nodeEnv });
    return { ok: true, modo: "teste_bypass" };
  }

  if (!secret) {
    if (nodeEnv === "production") {
      return { ok: false, motivo: "segredo_ausente_em_producao" };
    }
    logWarn("mp.webhook.assinatura_dev_sem_segredo", { nodeEnv });
    return { ok: true, modo: "dev_sem_segredo" };
  }

  const xSignature = opts.xSignature?.trim();
  if (!xSignature) {
    return { ok: false, motivo: "assinatura_ausente" };
  }

  const parsed = extrairTsEV1(xSignature);
  if (!parsed) {
    return { ok: false, motivo: "assinatura_malformada" };
  }

  const manifesto = montarManifestoAssinaturaMp({
    dataId: opts.dataId,
    requestId: opts.xRequestId,
    ts: parsed.ts,
  });
  const esperado = calcularAssinaturaMp(secret, manifesto);

  if (!hashesIguais(esperado, parsed.v1)) {
    return { ok: false, motivo: "assinatura_invalida" };
  }

  return { ok: true, modo: "validado" };
}
