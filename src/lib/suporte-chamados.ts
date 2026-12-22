/**
 * Suporte: a conversa entre o negócio (painel) e a equipe (admin e atendentes).
 * O que é comum aos dois lados mora aqui: ler o envio com anexos, guardar o
 * arquivo e avisar quem precisa responder.
 */
import "server-only";

import type { ChamadoAreaDestino } from "@/generated/prisma/client";
import { guardarArquivo, tipoDaFoto } from "@/lib/conversas/midia";
import { prisma } from "@/lib/prisma";

const MAX_ARQUIVOS = 3;
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_TEXTO = 5000;

export type ArquivoEnvio = { buf: Buffer; mime: string };
export type Envio = { campos: Record<string, string>; arquivos: ArquivoEnvio[] };

/** Aceita JSON ou formulário com arquivos. Foto e PDF, conferidos pelo conteúdo. */
export async function lerEnvio(request: Request): Promise<{ ok: true; envio: Envio } | { ok: false; erro: string }> {
  const campos: Record<string, string> = {};
  const arquivos: ArquivoEnvio[] = [];
  if (!(request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const corpo = (await request.json().catch(() => ({}))) as Record<string, unknown> | null;
    for (const [k, v] of Object.entries(corpo ?? {})) if (typeof v === "string" || typeof v === "boolean") campos[k] = String(v);
  } else {
    const form = await request.formData().catch(() => null);
    if (!form) return { ok: false, erro: "Não deu para ler o envio." };
    for (const [k, v] of form.entries()) {
      if (typeof v === "string") {
        campos[k] = v;
        continue;
      }
      if (!v.size) continue;
      if (arquivos.length >= MAX_ARQUIVOS) return { ok: false, erro: `Mande até ${MAX_ARQUIVOS} arquivos por vez.` };
      if (v.size > MAX_BYTES) return { ok: false, erro: "Arquivo grande demais: o limite é 8 MB." };
      const buf = Buffer.from(await v.arrayBuffer());
      const mime = tipoDaFoto(buf) ?? (buf.subarray(0, 5).toString("latin1") === "%PDF-" ? "application/pdf" : null);
      if (!mime) return { ok: false, erro: "Mande foto (JPG, PNG, WEBP) ou PDF." };
      arquivos.push({ buf, mime });
    }
  }
  if ((campos.conteudo ?? "").length > MAX_TEXTO || (campos.descricao ?? "").length > MAX_TEXTO) {
    return { ok: false, erro: "Mensagem longa demais." };
  }
  return { ok: true, envio: { campos, arquivos } };
}

export const pastaDoChamado = (chamadoId: string) => `suporte-${chamadoId}`;

export async function guardarAnexos(chamadoId: string, arquivos: ArquivoEnvio[]): Promise<string[]> {
  const nomes: string[] = [];
  for (const [i, a] of arquivos.entries()) nomes.push(await guardarArquivo(pastaDoChamado(chamadoId), `a${i}`, a.buf, a.mime));
  return nomes;
}

/** Texto de pessoa dentro de e-mail HTML. */
export const escaparHtml = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\n/g, "<br>");

/**
 * O negócio escreveu: avisa o sino do admin e a equipe. Enquanto o aviso
 * anterior desta conversa não foi lido, ele é atualizado em vez de repetir.
 */
export async function avisarEquipe(o: { chamadoId: string; titulo: string; origem: string; texto: string; novo: boolean; area: ChamadoAreaDestino; atendenteId: string | null }) {
  const url = `/admin/chamados/${o.chamadoId}`;
  const titulo = o.novo ? `Suporte: ${o.origem} chamou` : `Suporte: ${o.origem} respondeu`;
  const descricao = (o.texto || "Mandou um arquivo").replace(/\s+/g, " ").slice(0, 140);
  try {
    const { count } = await prisma.adminNotificacao.updateMany({ where: { url, lida: false }, data: { titulo, descricao, criadaEm: new Date() } });
    if (!count) await prisma.adminNotificacao.create({ data: { tipo: "CHAMADO", titulo, descricao, url } });
  } catch (e) {
    console.error("[suporte] sino do admin", e);
  }
  try {
    const { notificarAreaChamado, notificarRespostaChamado } = await import("@/lib/notificacoes-chamado");
    // Com atendente, só ele; sem atendente, a área inteira: ninguém fica falando sozinho.
    if (o.atendenteId && !o.novo) await notificarRespostaChamado({ atendenteId: o.atendenteId, titulo: o.titulo, autorNome: o.origem });
    else await notificarAreaChamado({ areaDestino: o.area, chamadoId: o.chamadoId, titulo: o.titulo, origem: o.origem });
  } catch (e) {
    console.error("[suporte] aviso da equipe", e);
  }
}

type ParaContar = { clienteLeuEm: Date | null; equipeLeuEm: Date | null; mensagens: { autorTipo: string; criadoEm: Date }[] };

/** `mensagens` do mais novo para o mais velho. Quem escreveu por último não espera. */
export const esperaEquipe = (c: Pick<ParaContar, "equipeLeuEm" | "mensagens">) => {
  const u = c.mensagens[0];
  return Boolean(u && u.autorTipo !== "ATENDENTE" && (!c.equipeLeuEm || c.equipeLeuEm < u.criadoEm));
};
export const novaParaCliente = (c: Pick<ParaContar, "clienteLeuEm" | "mensagens">) => {
  const u = c.mensagens[0];
  return Boolean(u && u.autorTipo === "ATENDENTE" && (!c.clienteLeuEm || c.clienteLeuEm < u.criadoEm));
};

const ultima = { orderBy: { criadoEm: "desc" }, take: 1, select: { autorTipo: true, criadoEm: true } } as const;

/** Respostas da equipe que o negócio ainda não abriu (bolinha no menu). */
export async function respostasNaoLidas(accountId: string) {
  return (await comRespostaNova(accountId)).length;
}
export async function comRespostaNova(accountId: string): Promise<string[]> {
  const l = await prisma.chamado.findMany({ where: { accountId, mensagens: { some: { autorTipo: "ATENDENTE" } } }, select: { id: true, clienteLeuEm: true, mensagens: ultima }, orderBy: { updatedAt: "desc" }, take: 50 });
  return l.filter(novaParaCliente).map((c) => c.id);
}

/** Conversas em que o negócio falou por último e ninguém da equipe abriu. */
export async function conversasEsperandoEquipe(area?: ChamadoAreaDestino) {
  const l = await prisma.chamado.findMany({
    where: { status: { notIn: ["RESOLVIDO", "FECHADO"] }, ...(area ? { areaDestino: area } : {}) },
    select: { equipeLeuEm: true, mensagens: ultima },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  return l.filter(esperaEquipe).length;
}
