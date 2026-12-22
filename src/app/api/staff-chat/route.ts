import { requireSuperAdminOrAtendenteAction } from "@/lib/auth-guards"
import { responderPergunta } from "@/lib/ia/responder"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    await requireSuperAdminOrAtendenteAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const body = (await request.json().catch(() => ({}))) as {
    mensagens?: { role: string; content: string }[]
    nomePainel?: string
  }

  const mensagens = Array.isArray(body.mensagens) ? body.mensagens : []
  const nomePainel = body.nomePainel?.trim() || "Staff"
  const ultimaPergunta = mensagens[mensagens.length - 1]?.content ?? ""

  if (!ultimaPergunta.trim()) {
    return NextResponse.json({ error: "Mensagem vazia." }, { status: 400 })
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({
      resposta:
        "A Poeira Tecnologia IA ainda não está configurada neste ambiente. Use o botão “Sugerir com IA” nos chamados quando disponível, ou consulte a documentação interna.",
      fonte: "ia" as const,
    })
  }

  const resultado = await responderPergunta({
    tipo: "staff-chat",
    canal: "suporte",
    pergunta: ultimaPergunta,
    mensagens: mensagens.map((m) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    })),
    accountId: null,
    contextoExtra: `Contexto: profissional do painel ${nomePainel}.`,
    fallback: "Não consegui responder agora. Tente novamente em instantes.",
  })

  return NextResponse.json({
    resposta: resultado.resposta,
    fonte: resultado.fonte,
  })
}
