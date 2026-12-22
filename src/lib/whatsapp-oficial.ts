/**
 * WhatsApp pela API oficial da Meta (WhatsApp Business Platform, Cloud API).
 *
 * - Cada unidade cola o token, o Phone Number ID e a chave secreta do app dela.
 *   Testamos na Meta antes de guardar; token e chave ficam cifrados.
 * - A Meta manda as mensagens para /api/webhooks/whatsapp/<unidadeId>. Só
 *   aceitamos o que vem assinado com a chave secreta do app (X-Hub-Signature-256).
 * - Com a API oficial ativa, o QR Code (Baileys) da unidade é desligado: as
 *   respostas, os lembretes e a IA saem por aqui.
 * - Regra da Meta: texto livre só até 24 horas depois da última mensagem do
 *   cliente. Fora disso a Meta recusa e a mensagem fica como "não saiu".
 */
import "server-only";

import crypto from "crypto";

import { cifrar, decifrar, ultimos4 } from "@/lib/ia/cofre";
import { prisma } from "@/lib/prisma";

const GRAPH = `https://graph.facebook.com/${process.env.WHATSAPP_GRAPH_VERSION || "v23.0"}`;

const soDigitos = (t: string) => t.replace(/\D/g, "");

type Credencial = { phoneNumberId: string; token: string };

/** Credencial da unidade, se a API oficial estiver ativa. */
export async function oficialAtivo(unidadeId: string): Promise<Credencial | null> {
  const o = await prisma.whatsappOficial.findUnique({
    where: { unidadeId },
    select: { ativo: true, phoneNumberId: true, tokenCifrado: true },
  });
  if (!o?.ativo) return null;
  return { phoneNumberId: o.phoneNumberId, token: decifrar(o.tokenCifrado) };
}

function erroDaMeta(j: unknown, status: number): string {
  const e = (j as { error?: { message?: string; code?: number } })?.error;
  if (e?.code === 131047 || /24 hours|re-engagement/i.test(e?.message ?? "")) {
    return "Passou de 24 horas desde a última mensagem do cliente: a Meta só deixa mandar modelo aprovado.";
  }
  if (e?.code === 190 || status === 401) return "O token não vale mais. Gere um novo e conecte de novo.";
  return e?.message ? `A Meta recusou: ${e.message}` : `A Meta respondeu ${status}.`;
}

/** Envia texto. Devolve o id da mensagem ou o motivo de não ter saído. */
export async function enviarOficial(
  c: Credencial,
  telefone: string,
  texto: string,
): Promise<{ ok: true; waId: string | null } | { ok: false; erro: string }> {
  const para = soDigitos(telefone);
  if (!para) return { ok: false, erro: "Telefone inválido." };
  try {
    const r = await fetch(`${GRAPH}/${encodeURIComponent(c.phoneNumberId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: para, type: "text", text: { preview_url: false, body: texto } }),
      signal: AbortSignal.timeout(15_000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, erro: erroDaMeta(j, r.status) };
    return { ok: true, waId: (j as { messages?: { id?: string }[] }).messages?.[0]?.id ?? null };
  } catch {
    return { ok: false, erro: "A Meta não respondeu. Tente de novo." };
  }
}

/** Envia foto, áudio ou PDF: sobe o arquivo na Meta e manda a mensagem com ele. */
export async function enviarArquivoOficial(
  c: Credencial,
  telefone: string,
  a: { tipo: "FOTO" | "AUDIO" | "DOCUMENTO"; buf: Buffer; mime: string; nome: string; legenda: string },
): Promise<{ ok: true; waId: string | null } | { ok: false; erro: string }> {
  const para = soDigitos(telefone);
  if (!para) return { ok: false, erro: "Telefone inválido." };
  const url = `${GRAPH}/${encodeURIComponent(c.phoneNumberId)}`;
  const tipoMime = a.mime === "audio/ogg" ? "audio/ogg; codecs=opus" : a.mime;
  try {
    const form = new FormData();
    form.append("messaging_product", "whatsapp");
    form.append("type", tipoMime);
    form.append("file", new Blob([new Uint8Array(a.buf)], { type: tipoMime }), a.nome);
    const s = await fetch(`${url}/media`, { method: "POST", headers: { Authorization: `Bearer ${c.token}` }, body: form, signal: AbortSignal.timeout(60_000) });
    const sj = (await s.json().catch(() => ({}))) as { id?: string };
    if (!s.ok || !sj.id) return { ok: false, erro: erroDaMeta(sj, s.status) };
    const legenda = a.legenda ? { caption: a.legenda } : {};
    const conteudo =
      a.tipo === "FOTO" ? { type: "image", image: { id: sj.id, ...legenda } } : a.tipo === "AUDIO" ? { type: "audio", audio: { id: sj.id } } : { type: "document", document: { id: sj.id, filename: a.nome, ...legenda } };
    const r = await fetch(`${url}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: para, ...conteudo }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, erro: erroDaMeta(j, r.status) };
    return { ok: true, waId: (j as { messages?: { id?: string }[] }).messages?.[0]?.id ?? null };
  } catch {
    return { ok: false, erro: "A Meta não respondeu. Tente de novo." };
  }
}

/** Confere token + Phone Number ID na Meta e devolve o número e o nome. */
async function testar(token: string, phoneNumberId: string) {
  const r = await fetch(`${GRAPH}/${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!r) return { ok: false as const, erro: "A Meta não respondeu. Tente de novo." };
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = (j as { error?: { code?: number } }).error;
    if (e?.code === 190 || r.status === 401) return { ok: false as const, erro: "Token inválido ou vencido." };
    if (e?.code === 100 || r.status === 404 || r.status === 400) return { ok: false as const, erro: "Phone Number ID não encontrado para este token." };
    return { ok: false as const, erro: erroDaMeta(j, r.status) };
  }
  const d = j as { display_phone_number?: string; verified_name?: string };
  return { ok: true as const, numero: d.display_phone_number ? soDigitos(d.display_phone_number) : null, nome: d.verified_name ?? null };
}

export async function conectarOficial(
  unidadeId: string,
  accountId: string,
  dados: { token: string; phoneNumberId: string; appSecret: string },
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const token = dados.token.trim();
  const phoneNumberId = soDigitos(dados.phoneNumberId);
  const appSecret = dados.appSecret.trim();
  if (token.length < 20) return { ok: false, erro: "Cole o token de acesso." };
  if (phoneNumberId.length < 8) return { ok: false, erro: "Cole o Phone Number ID (só números)." };
  if (!/^[a-f0-9]{32}$/i.test(appSecret)) return { ok: false, erro: "A chave secreta do app tem 32 letras e números." };

  const t = await testar(token, phoneNumberId);
  if (!t.ok) return t;

  const antes = await prisma.whatsappOficial.findUnique({ where: { unidadeId }, select: { verifyToken: true, phoneNumberId: true } });
  const comum = {
    accountId,
    phoneNumberId,
    numero: t.numero,
    nomeVerificado: t.nome,
    tokenCifrado: cifrar(token),
    tokenUltimos4: ultimos4(token),
    appSecretCifrado: cifrar(appSecret),
    ativo: true,
  };
  await prisma.whatsappOficial.upsert({
    where: { unidadeId },
    create: { unidadeId, verifyToken: crypto.randomBytes(18).toString("base64url"), ...comum },
    // Mesmo número: o webhook que já foi confirmado continua valendo.
    update: { ...comum, ...(antes?.phoneNumberId === phoneNumberId ? {} : { webhookOkEm: null }) },
  });

  // Um número por unidade: o QR Code sai.
  const { encerrarSessao } = await import("@/lib/baileys-sessions");
  await encerrarSessao(unidadeId).catch(() => {});
  await prisma.tenantSiteConfig.updateMany({
    where: { unidadeId },
    data: { whatsappConectado: true, whatsappNumero: t.numero, whatsappConectadoEm: new Date() },
  });
  return { ok: true };
}

export async function desconectarOficial(unidadeId: string) {
  await prisma.whatsappOficial.updateMany({ where: { unidadeId }, data: { ativo: false } });
  await prisma.tenantSiteConfig.updateMany({
    where: { unidadeId },
    data: { whatsappConectado: false, whatsappNumero: null, whatsappConectadoEm: null },
  });
}

/** O que a tela mostra (nunca o token nem a chave). */
export async function infoOficial(unidadeId: string) {
  const o = await prisma.whatsappOficial.findUnique({ where: { unidadeId } });
  if (!o) return null;
  const base = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  return {
    ativo: o.ativo,
    numero: o.numero,
    nome: o.nomeVerificado,
    phoneNumberId: o.phoneNumberId,
    tokenUltimos4: o.tokenUltimos4,
    webhookUrl: `${base}/api/webhooks/whatsapp/${o.unidadeId}`,
    verifyToken: o.verifyToken,
    webhookOk: Boolean(o.webhookOkEm),
    conectadoEm: o.atualizadoEm.toISOString(),
  };
}

/* ---------------------------------------------------------------- webhook */

/** GET da Meta para confirmar o webhook: devolve o challenge se o token bate. */
export async function confirmarWebhook(unidadeId: string, modo: string | null, token: string | null, challenge: string | null) {
  if (modo !== "subscribe" || !token || !challenge) return null;
  const o = await prisma.whatsappOficial.findUnique({ where: { unidadeId }, select: { verifyToken: true } });
  if (!o || !iguais(o.verifyToken, token)) return null;
  await prisma.whatsappOficial.update({ where: { unidadeId }, data: { webhookOkEm: new Date() } });
  return challenge;
}

function iguais(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

type MidiaMeta = { id?: string; mime_type?: string; caption?: string; filename?: string };
type MsgMeta = {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  image?: MidiaMeta;
  audio?: MidiaMeta;
  video?: MidiaMeta;
  document?: MidiaMeta;
  sticker?: MidiaMeta;
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  location?: { latitude?: number; longitude?: number; name?: string };
};
type CorpoMeta = {
  entry?: { changes?: { value?: { metadata?: { phone_number_id?: string }; contacts?: { wa_id?: string; profile?: { name?: string } }[]; messages?: MsgMeta[] } }[] }[];
};

/**
 * POST da Meta. Confere a assinatura com a chave secreta do app e grava cada
 * mensagem na conversa. Devolve false se a assinatura não bate.
 */
export async function receberWebhook(unidadeId: string, corpoBruto: string, assinatura: string | null): Promise<boolean> {
  const o = await prisma.whatsappOficial.findUnique({ where: { unidadeId } });
  if (!o || !assinatura) return false;
  const esperado = "sha256=" + crypto.createHmac("sha256", decifrar(o.appSecretCifrado)).update(corpoBruto).digest("hex");
  if (!iguais(esperado, assinatura)) return false;
  if (!o.ativo) return true;

  let corpo: CorpoMeta;
  try {
    corpo = JSON.parse(corpoBruto) as CorpoMeta;
  } catch {
    return true;
  }
  const cred = { phoneNumberId: o.phoneNumberId, token: decifrar(o.tokenCifrado) };
  const { registrarMensagem } = await import("@/lib/conversas/conversas");

  for (const entry of corpo.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const v = change.value ?? {};
      // Só o número desta unidade (um app pode ter vários números).
      if (v.metadata?.phone_number_id && v.metadata.phone_number_id !== o.phoneNumberId) continue;
      for (const m of v.messages ?? []) {
        const telefone = soDigitos(m.from ?? "");
        if (!telefone) continue;
        const nome = v.contacts?.find((c) => soDigitos(c.wa_id ?? "") === telefone)?.profile?.name ?? null;
        const lido = await lerMensagem(unidadeId, o.accountId, cred, m).catch((e) => {
          console.error("[whatsapp-oficial] mídia", e instanceof Error ? e.message : e);
          return { texto: rotuloDe(m), imagem: null, midia: null };
        });
        if (!lido.texto) continue;
        await registrarMensagem({
          unidadeId,
          telefone,
          jid: `${telefone}@s.whatsapp.net`,
          nome,
          texto: lido.texto,
          waId: m.id ?? null,
          daEquipe: false,
          imagem: lido.imagem,
          midia: lido.midia,
        });
      }
    }
  }
  return true;
}

function rotuloDe(m: MsgMeta): string {
  switch (m.type) {
    case "text":
      return m.text?.body ?? "";
    case "button":
      return m.button?.text ?? "";
    case "interactive":
      return m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "";
    case "location":
      return `[localização] ${m.location?.name ?? ""} ${m.location?.latitude ?? ""},${m.location?.longitude ?? ""}`.trim();
    case "image":
      return m.image?.caption ? `[foto] ${m.image.caption}` : "[foto]";
    case "audio":
      return "[áudio]";
    case "video":
      return m.video?.caption ? `[vídeo] ${m.video.caption}` : "[vídeo]";
    case "document":
      return `[documento${m.document?.filename ? ` ${m.document.filename}` : ""}]${m.document?.caption ? ` ${m.document.caption}` : ""}`;
    case "sticker":
      return "[figurinha]";
    case "contacts":
      return "[contato]";
    default:
      return "";
  }
}

const TIPO: Record<string, "FOTO" | "AUDIO" | "VIDEO" | "DOCUMENTO" | "FIGURINHA"> = {
  image: "FOTO",
  audio: "AUDIO",
  video: "VIDEO",
  document: "DOCUMENTO",
  sticker: "FIGURINHA",
};

/** Texto da mensagem; mídia é baixada da Meta, guardada e (áudio) transcrita. */
async function lerMensagem(unidadeId: string, accountId: string, c: Credencial, m: MsgMeta) {
  const texto = rotuloDe(m);
  const tipo = m.type ? TIPO[m.type] : undefined;
  const parte = m.type ? (m[m.type as keyof MsgMeta] as MidiaMeta | undefined) : undefined;
  if (!tipo || !parte?.id) return { texto, imagem: null, midia: null };

  const midia = await import("@/lib/conversas/midia");
  const info = await fetch(`${GRAPH}/${encodeURIComponent(parte.id)}`, {
    headers: { Authorization: `Bearer ${c.token}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!info.ok) return { texto, imagem: null, midia: null };
  const meta = (await info.json()) as { url?: string; file_size?: number; mime_type?: string };
  if (!meta.url || !meta.url.startsWith("https://")) return { texto, imagem: null, midia: null };
  if (Number(meta.file_size ?? 0) > midia.LIMITE_MIDIA_BYTES) return { texto: `${texto} (arquivo grande demais, veja no celular)`, imagem: null, midia: null };

  const r = await fetch(meta.url, { headers: { Authorization: `Bearer ${c.token}` }, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) return { texto, imagem: null, midia: null };
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > midia.LIMITE_MIDIA_BYTES) return { texto, imagem: null, midia: null };
  const mime = midia.mimeDeVerdade(tipo, buf, String(parte.mime_type ?? meta.mime_type ?? ""));
  if (!mime) return { texto, imagem: null, midia: null };

  const arquivo = { tipo, arquivo: await midia.guardarArquivo(unidadeId, m.id ?? "", buf, mime), mime };
  if (tipo === "AUDIO") {
    const fala = await midia.transcrever(accountId, buf, mime);
    return { texto: fala ? `[áudio] ${fala}` : "[áudio sem transcrição]", imagem: null, midia: arquivo };
  }
  const imagem = tipo === "FOTO" ? { base64: buf.toString("base64"), mediaType: mime } : null;
  return { texto, imagem, midia: arquivo };
}
