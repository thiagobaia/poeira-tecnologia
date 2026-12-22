import { acessoCrm, ajustar, conversaVisivel, erro, responder } from "@/lib/crm-plataforma/crm";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Abre a conversa (e marca como lida). */
export async function GET(_: Request, { params }: Ctx) {
  const a = await acessoCrm();
  if (!a) return erro("Acesso negado.", 401);
  const { id } = await params;
  const c = await conversaVisivel(id, a);
  if (!c) return erro("Conversa não encontrada.", 404);
  if (c.naoLidas) await prisma.conversaPlataforma.update({ where: { id }, data: { naoLidas: 0 } });
  const mensagens = await prisma.mensagemPlataforma.findMany({
    where: { conversaId: id },
    orderBy: { criadoEm: "desc" },
    take: 300,
    select: { id: true, direcao: true, autorNome: true, texto: true, enviada: true, criadoEm: true, midiaTipo: true, midiaMime: true, midiaArquivo: true },
  });
  return NextResponse.json({
    conversa: {
      id: c.id, nome: c.nome, telefone: c.telefone, setorId: c.setorId,
      responsavelId: c.responsavelId, responsavelNome: c.responsavelNome, status: c.status,
    },
    mensagens: mensagens.reverse().map(({ midiaArquivo, ...m }) => ({ ...m, temArquivo: Boolean(midiaArquivo) })),
  });
}

/** Responde pelo WhatsApp ou grava nota interna. */
export async function POST(request: Request, { params }: Ctx) {
  const a = await acessoCrm();
  if (!a) return erro("Acesso negado.", 401);
  const { id } = await params;
  if (!(await conversaVisivel(id, a))) return erro("Conversa não encontrada.", 404);
  const body = (await request.json().catch(() => ({}))) as { texto?: unknown; nota?: unknown };
  const texto = typeof body.texto === "string" ? body.texto.trim() : "";
  if (!texto) return erro("Escreva a mensagem.", 400);
  if (texto.length > 4000) return erro("Mensagem longa demais.", 400);
  const r = await responder(id, a, texto, body.nota === true);
  return NextResponse.json({
    ok: true,
    aviso: r.enviada ? null : "Ficou salva aqui, mas não saiu: o WhatsApp está desconectado ou a Meta recusou.",
  });
}

/** Transferir de setor, pegar/devolver e resolver/reabrir. */
export async function PATCH(request: Request, { params }: Ctx) {
  const a = await acessoCrm();
  if (!a) return erro("Acesso negado.", 401);
  const { id } = await params;
  if (!(await conversaVisivel(id, a))) return erro("Conversa não encontrada.", 404);
  const b = (await request.json().catch(() => ({}))) as { setorId?: unknown; responsavel?: unknown; status?: unknown };
  const d: Parameters<typeof ajustar>[2] = {};
  if (b.setorId === null || typeof b.setorId === "string") d.setorId = b.setorId || null;
  if (b.responsavel === "eu" || b.responsavel === null) d.responsavel = b.responsavel;
  if (b.status === "ABERTA" || b.status === "RESOLVIDA") d.status = b.status;
  const falha = await ajustar(id, a, d);
  if (falha) return erro(falha, 400);
  return NextResponse.json({ ok: true });
}
