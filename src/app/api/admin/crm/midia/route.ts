import { lerArquivo } from "@/lib/conversas/midia";
import { respostaDeMidia } from "@/lib/conversas/midia-resposta";
import { acessoCrm, erro, visiveis } from "@/lib/crm-plataforma/crm";
import { PLATAFORMA } from "@/lib/crm-plataforma/id";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Áudio, foto, vídeo ou documento de uma mensagem do CRM da plataforma. */
export async function GET(request: Request) {
  const a = await acessoCrm();
  if (!a) return erro("Acesso negado.", 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const m = await prisma.mensagemPlataforma.findFirst({
    where: { id, conversa: visiveis(a) },
    select: { midiaArquivo: true, midiaMime: true },
  });
  if (!m?.midiaArquivo) return erro("Arquivo não encontrado.", 404);
  const buf = await lerArquivo(PLATAFORMA, m.midiaArquivo);
  if (!buf) return erro("Arquivo não encontrado.", 404);
  return respostaDeMidia(request, buf, m.midiaMime);
}
