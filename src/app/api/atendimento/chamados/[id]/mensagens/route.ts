import {
  requireSuperAdminOrAtendenteAction,
} from "@/lib/auth-guards"
import { statusAposMensagemAtendente } from "@/lib/chamado-workflow"
import { prisma } from "@/lib/prisma"
import { escaparHtml, guardarAnexos, lerEnvio } from "@/lib/suporte-chamados"
import { buildTenantOrigin } from "@/lib/tenant"
import { NextResponse } from "next/server"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let session
  try {
    session = await requireSuperAdminOrAtendenteAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params
  const lido = await lerEnvio(request)
  if (!lido.ok) return NextResponse.json({ error: lido.erro }, { status: 400 })
  const { campos, arquivos } = lido.envio
  const conteudo = (campos.conteudo ?? "").trim()
  const geradoPorIA = campos.geradoPorIA === "true"

  if (!conteudo && !arquivos.length) {
    return NextResponse.json({ error: "Mensagem vazia." }, { status: 400 })
  }

  const chamado = await prisma.chamado.findUnique({
    where: { id },
    include: { account: { select: { email: true, nome: true, subdominios: { select: { slug: true }, take: 1 } } } },
  })

  if (!chamado) {
    return NextResponse.json({ error: "Não encontrado" }, { status: 404 })
  }

  // Quem responde é quem está logado, nunca o que a tela mandar.
  const profissional = await prisma.profissionalPlataforma.findUnique({
    where: { userId: session.user.id },
    select: { id: true, nome: true },
  })
  const profissionalId = profissional?.id ?? null

  const autorNome =
    profissional?.nome ??
    (session.user.role === "SUPER_ADMIN"
      ? session.user.name?.trim() || "Equipe de suporte"
      : "Equipe de suporte")

  const mensagem = await prisma.chamadoMensagem.create({
    data: {
      chamadoId: id,
      autorTipo: "ATENDENTE",
      autorNome,
      conteudo,
      anexos: await guardarAnexos(id, arquivos),
      atendenteId: profissionalId,
      geradoPorIA,
    },
  })

  const novoStatus = statusAposMensagemAtendente(chamado.status)
  await prisma.chamado.update({
    where: { id },
    data: {
      equipeLeuEm: new Date(),
      ...(novoStatus ? { status: novoStatus } : {}),
      ...(profissionalId && !chamado.atendenteId ? { atendenteId: profissionalId } : {}),
    },
  })

  if (chamado.account) {
    try {
      const { enviarEmail } = await import("@/lib/email")
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
      const slug = chamado.account.subdominios[0]?.slug
      const linkConversa = slug ? `${buildTenantOrigin(slug, baseUrl)}/suporte?abrir=${id}` : `${baseUrl}/dashboard`
      await enviarEmail({
        para: chamado.account.email,
        assunto: `[Poeira Tecnologia Suporte] Resposta: ${chamado.titulo}`,
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px">
            <p>Olá, <strong>${escaparHtml(chamado.account.nome)}</strong>!</p>
            <p>Nossa equipe respondeu ao seu chamado <strong>${escaparHtml(chamado.titulo)}</strong>:</p>
            <div style="background:#f0fdf4;border-left:4px solid #22c55e;padding:16px;border-radius:8px;margin:16px 0">
              <p style="margin:0">${escaparHtml(conteudo || "Mandamos um arquivo na conversa.")}</p>
            </div>
            <a href="${linkConversa}"
              style="display:inline-block;background:#1F5C3F;color:white;padding:12px 24px;border-radius:8px;text-decoration:none">
              Abrir a conversa
            </a>
          </div>
        `,
      })
    } catch (e) {
      console.error("[atendimento] Falha ao notificar cliente:", e)
    }
  }

  return NextResponse.json({ mensagem })
}
