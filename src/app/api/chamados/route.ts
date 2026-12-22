import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { avisarEquipe, escaparHtml, guardarAnexos, lerEnvio, novaParaCliente } from "@/lib/suporte-chamados"
import { NextResponse } from "next/server"

export const runtime = "nodejs"

export async function GET() {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const chamados = await prisma.chamado.findMany({
    where: { accountId: session.user.accountId },
    include: {
      atendente: { select: { nome: true, avatar: true, cargo: true } },
      mensagens: {
        orderBy: { criadoEm: "desc" },
        take: 1,
        select: { conteudo: true, criadoEm: true, autorTipo: true, anexos: true },
      },
      _count: { select: { mensagens: true } },
    },
    orderBy: { criadoEm: "desc" },
    take: 100,
  })

  return NextResponse.json({ chamados: chamados.map((c) => ({ ...c, nova: novaParaCliente(c) })) }, { headers: { "Cache-Control": "no-store" } })
}

/** Sem assunto, a primeira linha da mensagem vira o assunto. */
function assuntoDe(texto: string) {
  const linha = texto.split("\n").find((l) => l.trim())?.trim() ?? "Preciso de ajuda"
  return linha.length > 70 ? `${linha.slice(0, 69).trimEnd()}…` : linha
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const lido = await lerEnvio(request)
  if (!lido.ok) return NextResponse.json({ error: lido.erro }, { status: 400 })
  const { campos, arquivos } = lido.envio
  const descricao = (campos.descricao ?? "").trim()
  if (!descricao && !arquivos.length) {
    return NextResponse.json({ error: "Escreva o que você precisa." }, { status: 400 })
  }
  const titulo = (campos.titulo ?? "").trim().slice(0, 120) || assuntoDe(descricao)

  const account = await prisma.account.findUnique({
    where: { id: session.user.accountId },
    select: { nome: true, email: true },
  })
  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 })
  }

  // Freio: ninguém abre conversa sem parar (cada uma avisa a equipe por e-mail).
  const naHora = await prisma.chamado.count({ where: { accountId: session.user.accountId, criadoEm: { gte: new Date(Date.now() - 60 * 60_000) } } })
  if (naHora >= 10) {
    return NextResponse.json({ error: "Você já abriu várias conversas agora. Continue em uma delas." }, { status: 429 })
  }

  // Cliente nunca define urgência/área: sempre NORMAL + SUPORTE.
  const chamado = await prisma.chamado.create({
    data: {
      accountId: session.user.accountId,
      titulo,
      descricao: descricao || "Mandou um arquivo",
      prioridade: "NORMAL",
      abertoPor: account.nome,
      emailCliente: account.email,
      status: "ABERTO",
      areaDestino: "SUPORTE",
      clienteLeuEm: new Date(),
      contexto: {
        versaoPainel: (campos.versaoPainel ?? "").slice(0, 40) || null,
        browser: (request.headers.get("user-agent") ?? "").slice(0, 300) || null,
        urlOrigem: (campos.urlOrigem ?? "").slice(0, 300) || null,
        capturadoEm: new Date().toISOString(),
      },
    },
  })

  // A primeira mensagem é a do próprio cliente: a equipe responde em cima dela.
  await prisma.chamadoMensagem.create({
    data: { chamadoId: chamado.id, autorTipo: "CLIENTE", autorNome: account.nome, conteudo: descricao, anexos: await guardarAnexos(chamado.id, arquivos) },
  })

  await avisarEquipe({ chamadoId: chamado.id, titulo, origem: account.nome, texto: descricao, novo: true, area: "SUPORTE", atendenteId: null })

  const atendentes = await prisma.profissionalPlataforma.findMany({
    where: { cargo: "SUPORTE", ativo: true },
    select: { email: true },
  })
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  for (const atendente of atendentes) {
    try {
      const { enviarEmail } = await import("@/lib/email")
      await enviarEmail({
        para: atendente.email,
        assunto: `[Poeira Tecnologia Suporte] Novo chamado: ${titulo}`,
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px">
            <h1 style="font-size:20px">Novo chamado de suporte</h1>
            <p><strong>Cliente:</strong> ${escaparHtml(account.nome)}</p>
            <p><strong>E-mail:</strong> ${escaparHtml(account.email)}</p>
            <p><strong>Assunto:</strong> ${escaparHtml(titulo)}</p>
            <p style="background:#f9fafb;padding:12px;border-radius:8px">${escaparHtml(descricao)}</p>
            <a href="${baseUrl}/atendimento/chamados/${chamado.id}" style="display:inline-block;background:#1F5C3F;color:white;padding:12px 24px;border-radius:8px;text-decoration:none">Responder</a>
          </div>`,
      })
    } catch (e) {
      console.error("[chamados] Falha ao notificar atendente:", e)
    }
  }

  return NextResponse.json({ chamado: { id: chamado.id, titulo: chamado.titulo } })
}
