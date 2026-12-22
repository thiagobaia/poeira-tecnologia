/**
 * Webhook da API oficial do WhatsApp (Meta), um por unidade.
 * GET: a Meta confirma o endereço com o token de verificação.
 * POST: mensagens recebidas, assinadas com a chave secreta do app.
 */
import { NextResponse } from "next/server";

import { confirmarWebhook, receberWebhook } from "@/lib/whatsapp-oficial";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ unidadeId: string }> };

const idValido = (id: string) => /^[\w-]{10,40}$/.test(id);

export async function GET(request: Request, { params }: Ctx) {
  const { unidadeId } = await params;
  if (!idValido(unidadeId)) return new NextResponse(null, { status: 404 });
  const q = new URL(request.url).searchParams;
  const challenge = await confirmarWebhook(unidadeId, q.get("hub.mode"), q.get("hub.verify_token"), q.get("hub.challenge"));
  if (!challenge) return new NextResponse("Token de verificação não confere.", { status: 403 });
  return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
}

export async function POST(request: Request, { params }: Ctx) {
  const { unidadeId } = await params;
  if (!idValido(unidadeId)) return new NextResponse(null, { status: 404 });
  const corpo = await request.text();
  if (corpo.length > 1_000_000) return new NextResponse(null, { status: 413 });
  const ok = await receberWebhook(unidadeId, corpo, request.headers.get("x-hub-signature-256")).catch((e) => {
    console.error("[whatsapp-oficial] webhook", e instanceof Error ? e.message : e);
    // Responde 200 mesmo assim: a Meta repete o envio e duplicaria o erro.
    return true;
  });
  return ok ? NextResponse.json({ ok: true }) : new NextResponse(null, { status: 401 });
}
