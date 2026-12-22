import { acessoConversas, erro } from "@/lib/conversas/acesso";
import { lerArquivo } from "@/lib/conversas/midia";
import { respostaDeMidia } from "@/lib/conversas/midia-resposta";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Áudio, foto, vídeo ou documento de uma mensagem. Só para a equipe da unidade. */
export async function GET(request: Request) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const m = await prisma.mensagemWa.findFirst({
    where: { id, conversa: { unidadeId: a.unidadeId } },
    select: { midiaArquivo: true, midiaMime: true },
  });
  if (!m?.midiaArquivo) return erro("Arquivo não encontrado.", 404);
  const buf = await lerArquivo(a.unidadeId, m.midiaArquivo);
  if (!buf) return erro("Arquivo não encontrado.", 404);
  return respostaDeMidia(request, buf, m.midiaMime);
}
