/**
 * Postback do afiliado (servidor → servidor).
 *
 * Eventos: "cadastro" (conta indicada criada) e "pagamento" (comissão gerada),
 * mais "teste" pelo painel. Corpo JSON sem dados pessoais do cliente:
 * evento, id da indicação, sub, UTMs, valor, moeda e data.
 *
 * Assinatura: X-Poeira Tecnologia-Assinatura: sha256=<hex> com HMAC-SHA256(segredo,
 * `${timestamp}.${corpo}`), e X-Poeira Tecnologia-Timestamp (segundos). O afiliado
 * recalcula e compara; recusa timestamps velhos.
 *
 * Fila: até 3 tentativas (na hora, +1 min, +10 min); o cron
 * /api/cron/postbacks-afiliados processa as pendentes. Só as 50 últimas
 * entregas de cada afiliado ficam guardadas.
 */
import "server-only";

import { createHmac, randomBytes } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { prisma } from "@/lib/prisma";

export const EVENTOS_POSTBACK = ["cadastro", "pagamento"] as const;
export type EventoPostback = (typeof EVENTOS_POSTBACK)[number] | "teste";

const MAX_TENTATIVAS = 3;
const ESPERAS_MS = [60_000, 10 * 60_000];
const MANTER = 50;
const TIMEOUT_MS = 5_000;

export function novoSegredo(): string {
  return `kps_${randomBytes(24).toString("hex")}`;
}

export function assinar(segredo: string, timestamp: string, corpo: string): string {
  return `sha256=${createHmac("sha256", segredo).update(`${timestamp}.${corpo}`).digest("hex")}`;
}

// ---------------------------------------------------------------- URL segura (sem SSRF)

function ipPrivado(ip: string): boolean {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::") return true;
    if (v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb")) return true;
    const m = v.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return m ? ipPrivado(m[1]) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  );
}

/** Erro em português se a URL não puder receber postback; null se estiver ok. */
export async function problemaNaUrl(bruta: string): Promise<string | null> {
  let url: URL;
  try {
    url = new URL(bruta);
  } catch {
    return "URL inválida.";
  }
  const producao = process.env.NODE_ENV === "production";
  if (url.protocol !== "https:" && (producao || url.protocol !== "http:")) return "Use uma URL https://.";
  if (url.username || url.password) return "Tire usuário e senha da URL.";
  if (bruta.length > 500) return "URL longa demais.";
  if (!producao) return null; // em desenvolvimento, localhost é permitido para testar
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return "Endereço interno não é permitido.";
  try {
    const ips = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    if (ips.length === 0) return "Não achamos esse domínio.";
    if (ips.some((i) => ipPrivado(i.address))) return "Endereço interno não é permitido.";
  } catch {
    return "Não achamos esse domínio.";
  }
  return null;
}

// ---------------------------------------------------------------- Fila

type Dados = { sub?: string | null; utm_source?: string | null; utm_medium?: string | null; utm_campaign?: string | null; utm_content?: string | null; utm_term?: string | null; valor?: number | null };

/**
 * Coloca o evento na fila do afiliado (se ele pediu esse evento) e tenta
 * entregar na hora. Nunca lança: postback não pode quebrar cadastro nem pagamento.
 */
export async function enfileirarPostback(afiliadoId: string, evento: EventoPostback, indicacaoId: string | null, dados: Dados = {}): Promise<void> {
  try {
    const a = await prisma.afiliado.findUnique({
      where: { id: afiliadoId },
      select: { postbackUrl: true, postbackEventos: true, postbackSegredo: true },
    });
    if (!a?.postbackUrl || !a.postbackSegredo) return;
    if (evento !== "teste" && !a.postbackEventos.includes(evento)) return;

    let rastro: Dados = dados;
    if (indicacaoId && dados.sub === undefined) {
      const ind = await prisma.afiliadoIndicacao.findUnique({
        where: { id: indicacaoId },
        select: { sub: true, utmSource: true, utmMedium: true, utmCampaign: true, utmContent: true, utmTerm: true },
      });
      if (ind) {
        rastro = { ...dados, sub: ind.sub, utm_source: ind.utmSource, utm_medium: ind.utmMedium, utm_campaign: ind.utmCampaign, utm_content: ind.utmContent, utm_term: ind.utmTerm };
      }
    }
    const corpo = JSON.stringify({
      evento,
      id_indicacao: indicacaoId,
      sub: rastro.sub ?? null,
      utm_source: rastro.utm_source ?? null,
      utm_medium: rastro.utm_medium ?? null,
      utm_campaign: rastro.utm_campaign ?? null,
      utm_content: rastro.utm_content ?? null,
      utm_term: rastro.utm_term ?? null,
      valor: typeof rastro.valor === "number" ? Math.round(rastro.valor * 100) / 100 : null,
      moeda: "BRL",
      data: new Date().toISOString(),
    });
    const linha = await prisma.afiliadoPostback.create({
      data: { afiliadoId, evento, indicacaoId, url: a.postbackUrl, corpo },
      select: { id: true },
    });
    await podarLog(afiliadoId);
    await entregar(linha.id);
  } catch (err) {
    console.error("[postback] não enfileirado", { afiliadoId, evento, err });
  }
}

async function podarLog(afiliadoId: string) {
  const velhas = await prisma.afiliadoPostback.findMany({
    where: { afiliadoId },
    orderBy: { criadoEm: "desc" },
    skip: MANTER,
    select: { id: true },
  });
  if (velhas.length) await prisma.afiliadoPostback.deleteMany({ where: { id: { in: velhas.map((v) => v.id) } } });
}

/** Uma tentativa de entrega. Marca ENTREGUE, reagenda ou desiste na 3ª falha. */
export async function entregar(id: string): Promise<void> {
  const p = await prisma.afiliadoPostback.findUnique({
    where: { id },
    include: { afiliado: { select: { postbackSegredo: true } } },
  });
  if (!p || p.status !== "PENDENTE" || !p.afiliado.postbackSegredo) return;

  const tentativa = p.tentativas + 1;
  let respostaStatus: number | null = null;
  let erro: string | null = await problemaNaUrl(p.url);
  if (!erro) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    try {
      const r = await fetch(p.url, {
        method: "POST",
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "Poeira Tecnologia-Postback/1.0",
          "X-Poeira Tecnologia-Evento": p.evento,
          "X-Poeira Tecnologia-Entrega": p.id,
          "X-Poeira Tecnologia-Timestamp": timestamp,
          "X-Poeira Tecnologia-Assinatura": assinar(p.afiliado.postbackSegredo, timestamp, p.corpo),
        },
        body: p.corpo,
      });
      respostaStatus = r.status;
      if (r.status < 200 || r.status >= 300) erro = `Resposta HTTP ${r.status}`;
    } catch (e) {
      erro = e instanceof Error && e.name === "TimeoutError" ? "Sem resposta em 5 segundos" : "Não foi possível conectar";
    }
  }

  if (!erro) {
    await prisma.afiliadoPostback.update({ where: { id }, data: { status: "ENTREGUE", tentativas: tentativa, respostaStatus, erro: null, entregueEm: new Date() } });
    return;
  }
  const desistir = tentativa >= MAX_TENTATIVAS;
  await prisma.afiliadoPostback.update({
    where: { id },
    data: {
      status: desistir ? "FALHOU" : "PENDENTE",
      tentativas: tentativa,
      respostaStatus,
      erro,
      proximaEm: new Date(Date.now() + (ESPERAS_MS[tentativa - 1] ?? ESPERAS_MS[ESPERAS_MS.length - 1])),
    },
  });
}

/** Cron: entrega as pendentes cuja hora chegou. */
export async function processarPostbacksPendentes(limite = 100): Promise<number> {
  const pendentes = await prisma.afiliadoPostback.findMany({
    where: { status: "PENDENTE", proximaEm: { lte: new Date() } },
    orderBy: { proximaEm: "asc" },
    take: limite,
    select: { id: true },
  });
  for (const p of pendentes) await entregar(p.id);
  return pendentes.length;
}
