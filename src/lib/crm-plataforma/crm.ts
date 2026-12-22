/**
 * CRM da plataforma: o WhatsApp do dono do sistema, com setores.
 *
 * - Conversa nova cai na Entrada (sem setor). A equipe pega para si ou
 *   transfere para um setor; cada transferência fica registrada na conversa.
 * - O admin vê tudo. Quem é da equipe vê a Entrada, os setores dele, os setores
 *   sem ninguém e as conversas que pegou.
 * - Mensagem nova do contato reabre conversa resolvida.
 */
import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import type { Entrada } from "@/lib/conversas/conversas";
import { PLATAFORMA } from "@/lib/crm-plataforma/id";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const soDigitos = (t: string) => t.replace(/\D/g, "");
const previa = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, 140);

export const erro = (mensagem: string, status: number) => NextResponse.json({ erro: mensagem }, { status });

export type Acesso = { userId: string; nome: string; admin: boolean; setores: string[] };

/** Admin ou alguém da equipe logado. null = sem acesso. */
export async function acessoCrm(): Promise<Acesso | null> {
  const session = await auth();
  const u = session?.user;
  if (!u?.id || (u.role !== "SUPER_ADMIN" && u.role !== "ATENDENTE")) return null;
  const setores = await prisma.setorMembro.findMany({ where: { userId: u.id }, select: { setorId: true } });
  return { userId: u.id, nome: u.name ?? "Equipe", admin: u.role === "SUPER_ADMIN", setores: setores.map((s) => s.setorId) };
}

/** O que cada um enxerga. */
export function visiveis(a: Acesso): Prisma.ConversaPlataformaWhereInput {
  if (a.admin) return {};
  return {
    OR: [
      { setorId: null },
      { setorId: { in: a.setores } },
      { setor: { membros: { none: {} } } },
      { responsavelId: a.userId },
    ],
  };
}

export async function conversaVisivel(id: string, a: Acesso) {
  return prisma.conversaPlataforma.findFirst({ where: { AND: [{ id }, visiveis(a)] } });
}

/** Grava o que chega (ou sai pelo celular) no WhatsApp da plataforma. */
export async function registrarNaPlataforma(e: Entrada) {
  const texto = e.texto.trim();
  if (!texto) return;
  if (e.waId && (await prisma.mensagemPlataforma.findUnique({ where: { waId: e.waId }, select: { id: true } }))) return;
  const telefone = soDigitos(e.telefone);
  if (!telefone) return;

  const agora = new Date();
  const conversa = await prisma.conversaPlataforma.upsert({
    where: { telefone },
    create: {
      telefone,
      jid: e.jid,
      nome: e.nome,
      naoLidas: e.daEquipe ? 0 : 1,
      ultimaMensagemEm: agora,
      ultimaPrevia: previa(texto),
    },
    update: {
      jid: e.jid,
      ultimaMensagemEm: agora,
      ultimaPrevia: previa(texto),
      ...(e.daEquipe ? { naoLidas: 0 } : { naoLidas: { increment: 1 }, status: "ABERTA" }),
    },
  });
  // Nome só entra se ainda não tinha.
  if (e.nome && !conversa.nome) {
    await prisma.conversaPlataforma.updateMany({ where: { id: conversa.id, nome: null }, data: { nome: e.nome } });
  }

  await prisma.mensagemPlataforma.create({
    data: {
      conversaId: conversa.id,
      direcao: e.daEquipe ? "SAIDA" : "ENTRADA",
      autorNome: e.daEquipe ? "Pelo celular" : null,
      texto,
      waId: e.waId,
      midiaTipo: e.midia?.tipo ?? null,
      midiaArquivo: e.midia?.arquivo ?? null,
      midiaMime: e.midia?.mime ?? null,
    },
  });
}

/** Responde (sai pelo WhatsApp) ou grava nota interna. */
export async function responder(conversaId: string, a: Acesso, texto: string, nota: boolean) {
  const c = await prisma.conversaPlataforma.findUniqueOrThrow({ where: { id: conversaId } });
  let waId: string | null = null;
  if (!nota) {
    const { enviarPeloWhats } = await import("@/lib/conversas/conversas");
    waId = await enviarPeloWhats(PLATAFORMA, c.telefone, c.jid ?? `${c.telefone}@s.whatsapp.net`, texto).catch(() => null);
  }
  await prisma.mensagemPlataforma.create({
    data: { conversaId, direcao: nota ? "NOTA" : "SAIDA", autorNome: a.nome, texto, waId, enviada: nota || Boolean(waId) },
  });
  if (!nota) {
    await prisma.conversaPlataforma.update({
      where: { id: conversaId },
      data: {
        ultimaMensagemEm: new Date(),
        ultimaPrevia: previa(texto),
        naoLidas: 0,
        // Quem responde primeiro fica com a conversa.
        ...(c.responsavelId ? {} : { responsavelId: a.userId, responsavelNome: a.nome }),
      },
    });
  }
  return { enviada: nota || Boolean(waId) };
}

/** Transferir de setor, pegar/soltar e resolver/reabrir. Cada mudança vira um aviso na conversa. */
export async function ajustar(
  conversaId: string,
  a: Acesso,
  d: { setorId?: string | null; responsavel?: "eu" | null; status?: "ABERTA" | "RESOLVIDA" },
): Promise<string | null> {
  const c = await prisma.conversaPlataforma.findUniqueOrThrow({ where: { id: conversaId }, include: { setor: { select: { nome: true } } } });
  const data: Prisma.ConversaPlataformaUpdateInput = {};
  const eventos: string[] = [];

  if (d.setorId !== undefined && d.setorId !== c.setorId) {
    const novo = d.setorId ? await prisma.setorAtendimento.findUnique({ where: { id: d.setorId }, select: { id: true, nome: true } }) : null;
    if (d.setorId && !novo) return "Setor não existe mais.";
    data.setor = novo ? { connect: { id: novo.id } } : { disconnect: true };
    // Mudou de setor: volta para a fila do setor novo.
    data.responsavelId = null;
    data.responsavelNome = null;
    eventos.push(`${a.nome} transferiu para ${novo ? novo.nome : "a Entrada"}`);
  }
  if (d.responsavel !== undefined) {
    if (d.responsavel === "eu" && c.responsavelId !== a.userId) {
      data.responsavelId = a.userId;
      data.responsavelNome = a.nome;
      eventos.push(`${a.nome} pegou a conversa`);
    } else if (d.responsavel === null && c.responsavelId) {
      data.responsavelId = null;
      data.responsavelNome = null;
      eventos.push(`${a.nome} devolveu para a fila`);
    }
  }
  if (d.status && d.status !== c.status) {
    data.status = d.status;
    if (d.status === "RESOLVIDA") data.naoLidas = 0;
    eventos.push(d.status === "RESOLVIDA" ? `${a.nome} marcou como resolvida` : `${a.nome} reabriu`);
  }
  if (!eventos.length) return null;

  await prisma.$transaction([
    prisma.conversaPlataforma.update({ where: { id: conversaId }, data }),
    prisma.mensagemPlataforma.createMany({
      data: eventos.map((texto) => ({ conversaId, direcao: "EVENTO", autorNome: a.nome, texto })),
    }),
  ]);
  return null;
}
