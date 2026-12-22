import { acessoConversas, conversaDaUnidade, erro } from "@/lib/conversas/acesso";
import { ehEtapa, enviarArquivoPelaEquipe, ErroEnvio, responderPelaEquipe } from "@/lib/conversas/conversas";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Mensagens da conversa. Abrir marca como lida. */
export async function GET(request: Request, ctx: Ctx) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const { id } = await ctx.params;
  const conversa = await conversaDaUnidade(id, a.unidadeId);
  if (!conversa) return erro("Conversa não encontrada.", 404);

  const [mensagens, cliente] = await Promise.all([
    prisma.mensagemWa.findMany({
      where: { conversaId: id },
      orderBy: { criadoEm: "desc" },
      take: 200,
      select: { id: true, direcao: true, autor: true, autorNome: true, texto: true, enviada: true, criadoEm: true, midiaTipo: true, midiaArquivo: true, midiaMime: true },
    }),
    conversa.clienteId
      ? prisma.cliente.findFirst({ where: { id: conversa.clienteId, accountId: a.accountId }, select: { id: true, nome: true } })
      : null,
  ]);
  if (conversa.naoLidas) await prisma.conversaWa.update({ where: { id }, data: { naoLidas: 0 } });

  return NextResponse.json(
    {
      conversa: {
        id: conversa.id,
        nome: conversa.nome,
        telefone: conversa.telefone,
        etapa: conversa.etapa,
        iaLigada: conversa.iaLigada,
        iaPausadaAte: conversa.iaPausadaAte,
        cliente,
      },
      // O caminho do arquivo fica no servidor: a tela só sabe se tem.
      mensagens: mensagens.reverse().map(({ midiaArquivo, ...m }) => ({ ...m, temArquivo: Boolean(midiaArquivo) })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

const ajuste = z.object({
  etapa: z.string().optional(),
  iaLigada: z.boolean().optional(),
  nome: z.string().trim().max(80).optional(),
});

/** Muda etapa, liga/desliga a IA nesta conversa ou corrige o nome. */
export async function PATCH(request: Request, ctx: Ctx) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const { id } = await ctx.params;
  if (!(await conversaDaUnidade(id, a.unidadeId))) return erro("Conversa não encontrada.", 404);
  const lido = ajuste.safeParse(await request.json().catch(() => null));
  if (!lido.success) return erro("Dados inválidos.", 400);
  const { etapa, iaLigada, nome } = lido.data;
  if (etapa !== undefined && !ehEtapa(etapa)) return erro("Etapa inválida.", 400);
  await prisma.conversaWa.update({
    where: { id },
    data: {
      ...(etapa ? { etapa } : {}),
      // Religar a IA também tira a pausa de quando a equipe respondeu.
      ...(iaLigada !== undefined ? { iaLigada, ...(iaLigada ? { iaPausadaAte: null } : {}) } : {}),
      ...(nome !== undefined ? { nome: nome || null } : {}),
    },
  });
  return NextResponse.json({ ok: true });
}

const envio = z.object({ texto: z.string().min(1).max(4000), nota: z.boolean().default(false) });

/** Equipe responde (ou grava nota interna). */
export async function POST(request: Request, ctx: Ctx) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const { id } = await ctx.params;
  if (!(await conversaDaUnidade(id, a.unidadeId))) return erro("Conversa não encontrada.", 404);
  if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    const f = form?.get("arquivo");
    if (!f || typeof f === "string") return erro("Escolha um arquivo.", 400);
    if (f.size > 16 * 1024 * 1024) return erro("Arquivo grande demais: o limite é 16 MB.", 413);
    try {
      const { msg, motivo } = await enviarArquivoPelaEquipe(id, { buf: Buffer.from(await f.arrayBuffer()), nome: f.name }, String(form?.get("texto") ?? ""), a.autorNome);
      return NextResponse.json({ ok: true, enviada: msg.enviada, aviso: msg.enviada ? null : `Ficou salvo aqui, mas não saiu: ${motivo ?? "o WhatsApp está desconectado."}` });
    } catch (e) {
      if (e instanceof ErroEnvio) return erro(e.message, 400);
      throw e;
    }
  }
  const lido = envio.safeParse(await request.json().catch(() => null));
  if (!lido.success) return erro("Escreva a mensagem.", 400);
  const msg = await responderPelaEquipe(id, lido.data.texto, a.autorNome, lido.data.nota);
  return NextResponse.json({
    ok: true,
    enviada: msg.enviada,
    aviso: !lido.data.nota && !msg.enviada ? "Ficou salva aqui, mas não saiu: o WhatsApp está desconectado." : null,
  });
}
