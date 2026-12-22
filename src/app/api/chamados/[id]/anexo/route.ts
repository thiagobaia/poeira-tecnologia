import { auth } from "@/lib/auth"
import { lerArquivo } from "@/lib/conversas/midia"
import { respostaDeMidia } from "@/lib/conversas/midia-resposta"
import { prisma } from "@/lib/prisma"
import { pastaDoChamado } from "@/lib/suporte-chamados"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" }

/** Foto ou PDF da conversa de suporte: só o negócio dono dela e a equipe abrem. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  const naoAchei = () => new Response("Arquivo não encontrado.", { status: 404 })
  if (!session?.user) return naoAchei()
  const { id } = await params
  const url = new URL(request.url)
  const equipe = session.user.role === "SUPER_ADMIN" || session.user.role === "ATENDENTE"
  if (!equipe && !session.user.accountId) return naoAchei()
  const m = await prisma.chamadoMensagem.findFirst({
    where: { id: url.searchParams.get("m") ?? "", chamadoId: id, ...(equipe ? {} : { chamado: { accountId: session.user.accountId } }) },
    select: { anexos: true },
  })
  const nome = m?.anexos[Number(url.searchParams.get("n") ?? 0)]
  const buf = nome ? await lerArquivo(pastaDoChamado(id), nome) : null
  if (!nome || !buf) return naoAchei()
  return respostaDeMidia(request, buf, MIME[nome.split(".").at(-1) ?? ""] ?? null)
}
