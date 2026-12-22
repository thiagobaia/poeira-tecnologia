import { auth } from "@/lib/auth"
import { statusAposMensagemCliente } from "@/lib/chamado-workflow"
import { prisma } from "@/lib/prisma"
import { avisarEquipe, escaparHtml, guardarAnexos, lerEnvio } from "@/lib/suporte-chamados"
import { NextResponse } from "next/server"

export const runtime = "nodejs"

type Ctx = { params: Promise<{ id: string }> }

/** Conversa do negócio com a equipe. Abrir marca como lida. */
export async function GET(_request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const { id } = await params

  const chamado = await prisma.chamado.findFirst({
    where: { id, accountId: session.user.accountId },
    select: { id: true, titulo: true, status: true, criadoEm: true, equipeLeuEm: true, clienteLeuEm: true, atendente: { select: { nome: true, avatar: true, cargo: true } } },
  })
  if (!chamado) {
    return NextResponse.json({ error: "Chamado não encontrado." }, { status: 404 })
  }

  const mensagens = await prisma.chamadoMensagem.findMany({
    where: { chamadoId: id },
    orderBy: { criadoEm: "asc" },
    select: { id: true, autorTipo: true, autorNome: true, conteudo: true, anexos: true, criadoEm: true, atendente: { select: { nome: true, avatar: true } } },
  })
  const ultima = mensagens.at(-1)
  if (ultima && (!chamado.clienteLeuEm || chamado.clienteLeuEm < ultima.criadoEm)) {
    await prisma.chamado.update({ where: { id }, data: { clienteLeuEm: new Date() } })
  }

  return NextResponse.json({ chamado, mensagens }, { headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const { id } = await params

  const lido = await lerEnvio(request)
  if (!lido.ok) return NextResponse.json({ error: lido.erro }, { status: 400 })
  const conteudo = (lido.envio.campos.conteudo ?? "").trim()
  if (!conteudo && !lido.envio.arquivos.length) {
    return NextResponse.json({ error: "Mensagem vazia." }, { status: 400 })
  }

  const chamado = await prisma.chamado.findFirst({
    where: { id, accountId: session.user.accountId },
    include: { atendente: { select: { email: true } }, account: { select: { nome: true } } },
  })
  if (!chamado) {
    return NextResponse.json({ error: "Chamado não encontrado." }, { status: 404 })
  }
  if (chamado.status === "FECHADO") {
    return NextResponse.json({ error: "Esta conversa foi encerrada. Comece uma nova." }, { status: 400 })
  }

  const origem = chamado.account?.nome ?? "Cliente"
  const mensagem = await prisma.chamadoMensagem.create({
    data: { chamadoId: id, autorTipo: "CLIENTE", autorNome: origem, conteudo, anexos: await guardarAnexos(id, lido.envio.arquivos) },
  })

  const novoStatus = statusAposMensagemCliente(chamado.status)
  await prisma.chamado.update({
    where: { id },
    data: { clienteLeuEm: new Date(), ...(novoStatus ? { status: novoStatus, resolvidoEm: null, fechadoEm: null } : {}) },
  })

  await avisarEquipe({ chamadoId: id, titulo: chamado.titulo, origem, texto: conteudo, novo: false, area: chamado.areaDestino, atendenteId: chamado.atendenteId })

  if (chamado.atendente?.email) {
    try {
      const { enviarEmail } = await import("@/lib/email")
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
      await enviarEmail({
        para: chamado.atendente.email,
        assunto: `[Poeira Tecnologia Suporte] Nova resposta: ${chamado.titulo}`,
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px">
            <p><strong>${escaparHtml(origem)}</strong> respondeu em <strong>${escaparHtml(chamado.titulo)}</strong>:</p>
            <p style="background:#f9fafb;padding:12px;border-radius:8px">${escaparHtml(conteudo || "Mandou um arquivo")}</p>
            <a href="${baseUrl}/atendimento/chamados/${id}" style="display:inline-block;background:#1F5C3F;color:white;padding:12px 24px;border-radius:8px;text-decoration:none">Ver conversa</a>
          </div>`,
      })
    } catch (e) {
      console.error("[chamados] Falha ao notificar atendente:", e)
    }
  }

  return NextResponse.json({ mensagem })
}
