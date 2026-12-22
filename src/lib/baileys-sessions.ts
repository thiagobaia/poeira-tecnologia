/**
 * Sessões Baileys em memória por unidade (unidadeId).
 *
 * IMPORTANTE: ao reiniciar o servidor, o Map é limpo e as conexões precisam
 * ser restabelecidas (novo QR ou reconexão via credenciais em disco em
 * storage/whatsapp/{unidadeId}/). Fora da pasta temporária de propósito: ela é
 * limpa quando o servidor reinicia e o negócio teria que ler o QR de novo.
 */
import { prisma } from "@/lib/prisma";
import { normalizeBrazilWhatsappNumber } from "@/lib/whatsapp";
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  isJidStatusBroadcast,
  downloadMediaMessage,
  jidNormalizedUser,
  useMultiFileAuthState,
  type WAMessage,
  type WASocket,
} from "@whiskeysockets/baileys";
import type { Boom } from "@hapi/boom";
import fs from "fs/promises";
import os from "os";
import path from "path";
import pino from "pino";
import QRCode from "qrcode";

export type BaileysEstado = "DESCONECTADO" | "AGUARDANDO_QR" | "CONECTADO";

type BaileysSession = {
  unidadeId: string;
  socket: WASocket | null;
  estado: BaileysEstado;
  qrCode: string | null;
  numero: string | null;
  iniciando: boolean;
};

// No processo inteiro: o boot, as rotas e as rotinas são pacotes separados no Next
// e, sem isto, cada um abriria a própria conexão com o mesmo número.
const g = globalThis as typeof globalThis & { __sessoesWhatsapp?: Map<string, BaileysSession> };
const sessions = (g.__sessoesWhatsapp ??= new Map<string, BaileysSession>());

const PASTA_SESSOES = process.env.PLATAFORMA_WHATSAPP_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "storage", "whatsapp");

function getAuthDir(unidadeId: string) {
  return path.join(PASTA_SESSOES, unidadeId);
}

// Versões antigas guardavam na pasta temporária:
// traz o que ainda estiver lá, uma vez só.
async function trazerSessoesAntigas() {
  if (await fs.stat(PASTA_SESSOES).catch(() => null)) return;
  await fs.mkdir(PASTA_SESSOES, { recursive: true, mode: 0o700 });
  await fs.cp(path.join(os.tmpdir(), "baileys-sessions"), PASTA_SESSOES, { recursive: true }).catch(() => {});
}

export function getEstado(unidadeId: string): BaileysEstado {
  return sessions.get(unidadeId)?.estado ?? "DESCONECTADO";
}

export function getQR(unidadeId: string): string | null {
  return sessions.get(unidadeId)?.qrCode ?? null;
}

export function getNumeroSessao(unidadeId: string): string | null {
  return sessions.get(unidadeId)?.numero ?? null;
}

async function salvarConexaoNoBanco(unidadeId: string, numero: string) {
  const unidade = await prisma.unidade.findUnique({
    where: { id: unidadeId },
    select: { accountId: true },
  });
  if (!unidade) return;

  const data = {
    whatsappConectado: true,
    whatsappNumero: numero,
    whatsappConectadoEm: new Date(),
  };

  await prisma.tenantSiteConfig.upsert({
    where: { unidadeId },
    update: data,
    create: {
      unidadeId,
      accountId: unidade.accountId,
      ...data,
    },
  });
}

export async function limparConexaoNoBanco(unidadeId: string) {
  await prisma.tenantSiteConfig.updateMany({
    where: { unidadeId },
    data: {
      whatsappConectado: false,
      whatsappNumero: null,
      whatsappConectadoEm: null,
    },
  });
}

export async function iniciarSessao(unidadeId: string): Promise<void> {
  const existing = sessions.get(unidadeId);
  if (
    existing &&
    (existing.estado === "CONECTADO" ||
      existing.estado === "AGUARDANDO_QR" ||
      existing.iniciando)
  ) {
    return;
  }

  const session: BaileysSession = {
    unidadeId,
    socket: null,
    estado: "AGUARDANDO_QR",
    qrCode: null,
    numero: null,
    iniciando: true,
  };
  sessions.set(unidadeId, session);

  try {
    const authDir = getAuthDir(unidadeId);
    await fs.mkdir(authDir, { recursive: true });

    const { state, saveCreds } = await useMultiFileAuthState(authDir);
    // Versão atual do WhatsApp Web: com a versão que vem no pacote, o WhatsApp
    // recusa (erro 405) e o QR nunca aparece.
    const web = await fetchLatestWaWebVersion({}).catch(() => null);
    const { version } = web?.isLatest ? web : await fetchLatestBaileysVersion();

    const socket = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: "silent" }),
      printQRInTerminal: false,
      browser: ["Poeira Tecnologia", "Chrome", "1.0.0"],
    });

    session.socket = socket;
    session.iniciando = false;

    socket.ev.on("creds.update", saveCreds);

    // CRM de conversas: toda mensagem de conversa individual vai para o painel.
    socket.ev.on("messages.upsert", ({ messages, type }) => {
      if (type !== "notify") return;
      for (const m of messages) void registrarNoCrm(unidadeId, m).catch((e) => console.error("[conversas] registrar", e instanceof Error ? e.message : e));
    });

    socket.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        session.estado = "AGUARDANDO_QR";
        try {
          session.qrCode = await QRCode.toDataURL(qr);
        } catch {
          session.qrCode = null;
        }
      }

      if (connection === "open") {
        session.estado = "CONECTADO";
        session.qrCode = null;
        const jid = socket.user?.id ?? "";
        const numero = jid.split(":")[0]?.split("@")[0] ?? null;
        session.numero = numero;
        if (numero) {
          await salvarConexaoNoBanco(unidadeId, numero).catch(() => {});
        }
      }

      if (connection === "close") {
        const statusCode = (lastDisconnect?.error as Boom | undefined)?.output
          ?.statusCode;

        if (statusCode === DisconnectReason.loggedOut) {
          session.estado = "DESCONECTADO";
          session.qrCode = null;
          session.numero = null;
          sessions.delete(unidadeId);
          await limparConexaoNoBanco(unidadeId).catch(() => {});
          return;
        }

        if (statusCode === DisconnectReason.restartRequired) {
          sessions.delete(unidadeId);
          await iniciarSessao(unidadeId).catch(() => {});
          return;
        }

        session.estado = "DESCONECTADO";
        session.qrCode = null;
      }
    });
  } catch {
    sessions.delete(unidadeId);
    throw new Error("Não foi possível iniciar a sessão do WhatsApp.");
  }
}

function textoDaMensagem(m: WAMessage): string {
  const c = m.message;
  if (!c) return "";
  return (
    c.conversation ??
    c.extendedTextMessage?.text ??
    c.imageMessage?.caption ??
    c.videoMessage?.caption ??
    (c.imageMessage ? "[foto]" : c.audioMessage ? "[áudio]" : c.videoMessage ? "[vídeo]" : c.documentMessage ? "[documento]" : c.stickerMessage ? "[figurinha]" : "")
  );
}

async function registrarNoCrm(unidadeId: string, m: WAMessage) {
  const jid = m.key.remoteJid ?? "";
  if (!jid || isJidGroup(jid) || isJidBroadcast(jid) || isJidStatusBroadcast(jid) || isJidNewsletter(jid)) return;
  let texto = textoDaMensagem(m);
  if (!texto) return;
  // Conversa por @lid: o telefone vem no remoteJidAlt.
  const alt = (m.key as { remoteJidAlt?: string }).remoteJidAlt;
  const telefoneJid = jid.endsWith("@s.whatsapp.net") ? jid : alt?.endsWith("@s.whatsapp.net") ? alt : null;
  if (!telefoneJid) return;
  const telefone = jidNormalizedUser(telefoneJid).split("@")[0] ?? "";

  const midia = await lerMidia(unidadeId, m).catch((e) => {
    console.error("[conversas] mídia", e instanceof Error ? e.message : e);
    return null;
  });
  if (midia) texto = midia.texto;

  const { registrarMensagem } = await import("@/lib/conversas/conversas");
  await registrarMensagem({
    unidadeId,
    telefone,
    jid,
    nome: m.key.fromMe ? null : (m.pushName ?? null),
    texto,
    waId: m.key.id ?? null,
    daEquipe: Boolean(m.key.fromMe),
    imagem: midia?.imagem ?? null,
    midia: midia?.arquivo ?? null,
  });
}

/**
 * Baixa e guarda áudio, foto, vídeo, documento e figurinha. Áudio do cliente é
 * transcrito; foto vai para a IA olhar. Veja conversas/midia.ts.
 */
async function lerMidia(unidadeId: string, m: WAMessage) {
  const c = m.message;
  if (!c) return null;
  const doc = c.documentMessage ?? c.documentWithCaptionMessage?.message?.documentMessage;
  const parte = c.audioMessage ?? c.imageMessage ?? c.videoMessage ?? doc ?? c.stickerMessage;
  if (!parte) return null;
  const tipo = c.audioMessage ? "AUDIO" : c.imageMessage ? "FOTO" : c.videoMessage ? "VIDEO" : doc ? "DOCUMENTO" : "FIGURINHA";
  const legenda = ("caption" in parte ? String(parte.caption ?? "") : "").trim();
  const nomeDoc = doc?.fileName ? ` ${doc.fileName}` : "";
  const rotulo = { AUDIO: "[áudio]", FOTO: "[foto]", VIDEO: "[vídeo]", DOCUMENTO: `[documento${nomeDoc}]`, FIGURINHA: "[figurinha]" }[tipo];
  const base = legenda ? `${rotulo} ${legenda}` : rotulo;

  const midia = await import("@/lib/conversas/midia");
  if (Number(parte.fileLength ?? 0) > midia.LIMITE_MIDIA_BYTES) return { texto: `${base} (arquivo grande demais, veja no celular)`, imagem: null, arquivo: null };
  const buf = (await downloadMediaMessage(m, "buffer", {})) as Buffer;
  const mime = buf.length <= midia.LIMITE_MIDIA_BYTES ? midia.mimeDeVerdade(tipo, buf, String(parte.mimetype ?? "")) : null;
  if (!mime) return { texto: base, imagem: null, arquivo: null };
  const caminho = await midia.guardarArquivo(unidadeId, m.key.id ?? "", buf, mime);
  const arquivo = { tipo, arquivo: caminho, mime };

  if (tipo === "AUDIO" && !m.key.fromMe) {
    const u = await prisma.unidade.findUnique({ where: { id: unidadeId }, select: { accountId: true } });
    const fala = u ? await midia.transcrever(u.accountId, buf, mime) : null;
    return { texto: fala ? `[áudio] ${fala}` : "[áudio sem transcrição]", imagem: null, arquivo };
  }
  const imagem = tipo === "FOTO" && !m.key.fromMe ? { base64: buf.toString("base64"), mediaType: mime } : null;
  return { texto: base, imagem, arquivo };
}

/** Envia para um JID já conhecido (resposta do CRM). Devolve o id da mensagem ou null. */
export async function enviarParaJid(unidadeId: string, jid: string, texto: string): Promise<string | null> {
  if (getEstado(unidadeId) !== "CONECTADO") await ensureSessaoAtiva(unidadeId);
  const socket = sessions.get(unidadeId)?.socket;
  if (!socket || getEstado(unidadeId) !== "CONECTADO") return null;
  const r = await socket.sendMessage(jid, { text: texto });
  return r?.key.id ?? null;
}

export type ArquivoSaida = { tipo: "FOTO" | "AUDIO" | "DOCUMENTO"; buf: Buffer; mime: string; nome: string; legenda: string; segundos?: number };

/** Envia foto, áudio ou PDF. OGG sai como nota de voz. */
export async function enviarArquivoParaJid(unidadeId: string, jid: string, a: ArquivoSaida): Promise<string | null> {
  if (getEstado(unidadeId) !== "CONECTADO") await ensureSessaoAtiva(unidadeId);
  const socket = sessions.get(unidadeId)?.socket;
  if (!socket || getEstado(unidadeId) !== "CONECTADO") return null;
  const caption = a.legenda || undefined;
  const r = await socket.sendMessage(
    jid,
    a.tipo === "FOTO"
      ? { image: a.buf, mimetype: a.mime, caption }
      : a.tipo === "AUDIO"
        ? { audio: a.buf, mimetype: a.mime === "audio/ogg" ? "audio/ogg; codecs=opus" : a.mime, ptt: a.mime === "audio/ogg", seconds: a.segundos }
        : { document: a.buf, mimetype: a.mime, fileName: a.nome, caption },
  );
  return r?.key.id ?? null;
}

/** Qual destes números existe no WhatsApp (o nono dígito varia). null = nenhum, ou desconectado. */
export async function acharNoWhatsapp(unidadeId: string, numeros: string[]): Promise<string | null> {
  const socket = sessions.get(unidadeId)?.socket;
  if (!socket || getEstado(unidadeId) !== "CONECTADO") return null;
  const achados = await socket.onWhatsApp(...new Set(numeros)).catch(() => undefined);
  return achados?.find((x) => x.exists)?.jid ?? null;
}

/** No boot: reabre as sessões que têm credencial salva, para as conversas chegarem sem ninguém abrir o painel. */
export async function restaurarSessoesSalvas() {
  await trazerSessoesAntigas();
  const pastas = await fs.readdir(PASTA_SESSOES).catch(() => [] as string[]);
  for (const unidadeId of pastas) {
    if (await authDirHasCreds(unidadeId)) await iniciarSessao(unidadeId).catch(() => {});
  }
}

export async function encerrarSessao(unidadeId: string): Promise<void> {
  const session = sessions.get(unidadeId);

  if (session?.socket) {
    try {
      await session.socket.logout();
    } catch {
      try {
        session.socket.end(undefined);
      } catch {
        // ignora falha ao encerrar socket
      }
    }
  }

  sessions.delete(unidadeId);

  const authDir = getAuthDir(unidadeId);
  await fs.rm(authDir, { recursive: true, force: true }).catch(() => {});
  await limparConexaoNoBanco(unidadeId).catch(() => {});
}

export async function enviarMensagemViaBaileys(
  unidadeId: string,
  telefone: string,
  mensagem: string,
): Promise<boolean> {
  console.log("[WA-DEBUG] unidadeId:", unidadeId);
  console.log("[WA-DEBUG] sessão existe:", sessions.has(unidadeId));
  console.log("[WA-DEBUG] estado da sessão:", sessions.get(unidadeId)?.estado);
  console.log("[WA-DEBUG] socket existe:", !!sessions.get(unidadeId)?.socket);
  console.log("[WA-DEBUG] telefone recebido:", telefone);

  const session = sessions.get(unidadeId);
  if (!session || session.estado !== "CONECTADO" || !session.socket) {
    console.log("[WhatsApp] enviarMensagemViaBaileys: sessão indisponível", {
      unidadeId,
      estado: session?.estado ?? "DESCONECTADO",
      temSocket: Boolean(session?.socket),
    });
    return false;
  }

  const socket = session.socket;

  try {
    let jid: string;

    if (!telefone.trim()) {
      const userJid = socket.user?.id;
      if (!userJid) {
        console.log("[WA-DEBUG] telefone vazio e socket.user.id indisponível");
        return false;
      }
      jid = userJid.includes("@") ? userJid : `${userJid}@s.whatsapp.net`;
    } else {
      try {
        const numero = normalizeBrazilWhatsappNumber(telefone);
        jid = `${numero}@s.whatsapp.net`;
      } catch {
        console.log("[WhatsApp] enviarMensagemViaBaileys: telefone inválido", telefone);
        return false;
      }
    }

    console.log("[WA-DEBUG] JID gerado:", jid);
    console.log("[WA-DEBUG] socket.user:", socket.user);
    console.log("[WA-DEBUG] socket.user.id:", socket.user?.id);
    console.log(
      "[WA-DEBUG] socket.authState:",
      socket.authState?.creds?.registered,
    );

    try {
      console.log("[WA-DEBUG] Chamando sendMessage...");
      const result = await socket.sendMessage(jid, { text: mensagem });
      console.log("[WA-DEBUG] sendMessage resultado:", JSON.stringify(result));
      return true;
    } catch (err) {
      console.error("[WA-DEBUG] sendMessage ERRO:", err);
      throw err;
    }
  } catch (error) {
    console.log("[WhatsApp] sendMessage erro:", error);
    return false;
  }
}

async function authDirHasCreds(unidadeId: string): Promise<boolean> {
  try {
    await fs.access(path.join(getAuthDir(unidadeId), "creds.json"));
    return true;
  } catch {
    return false;
  }
}

export async function aguardarEstadoConectado(
  unidadeId: string,
  timeoutMs = 12000,
): Promise<boolean> {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    if (getEstado(unidadeId) === "CONECTADO") {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  return getEstado(unidadeId) === "CONECTADO";
}

/** Tenta restaurar sessão a partir das credenciais em disco (ex.: outro worker do Next.js). */
export async function ensureSessaoAtiva(unidadeId: string): Promise<BaileysEstado> {
  if (getEstado(unidadeId) === "CONECTADO") {
    return "CONECTADO";
  }

  if (!(await authDirHasCreds(unidadeId))) {
    return "DESCONECTADO";
  }

  console.log("[WhatsApp] Restaurando sessão a partir de credenciais em disco:", unidadeId);
  await iniciarSessao(unidadeId);
  await aguardarEstadoConectado(unidadeId);
  return getEstado(unidadeId);
}

/** Limpa estado obsoleto no banco quando não há sessão em memória (ex.: após restart). */
export async function sincronizarEstadoAposRestart(unidadeId: string) {
  if (sessions.has(unidadeId)) {
    return;
  }

  await prisma.tenantSiteConfig.updateMany({
    where: { unidadeId, whatsappConectado: true },
    data: {
      whatsappConectado: false,
      whatsappNumero: null,
      whatsappConectadoEm: null,
    },
  });
}
