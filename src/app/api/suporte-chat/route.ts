import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { responderPergunta } from "@/lib/ia/responder"
import {
  estadoContaCanonico,
  type EstadoContaCanonico,
} from "@/lib/estado-conta-canonico"
import type { SubscriptionAcesso } from "@/lib/assinatura-acesso"
import { NextResponse } from "next/server"

/** Alinhado ao dashboard: ATIVO / CANCELADO_COM_ACESSO / PROVISORIO. */
const CHAT_SUPORTE_LIBERADO: ReadonlySet<EstadoContaCanonico> = new Set([
  "ATIVO",
  "CANCELADO_COM_ACESSO",
  "PROVISORIO",
])

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const accountId = session.user.accountId
  const [account, subscriptions] = await Promise.all([
    prisma.account.findUnique({
      where: { id: accountId },
      select: { status: true, trialExpiraEm: true },
    }),
    prisma.subscription.findMany({
      where: { accountId },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
      take: 50,
    }),
  ])

  if (!account) {
    return NextResponse.json({ error: "Plano necessário" }, { status: 403 })
  }

  const { estado } = estadoContaCanonico(
    { status: account.status, trialExpiraEm: account.trialExpiraEm },
    subscriptions as SubscriptionAcesso[],
  )

  if (!CHAT_SUPORTE_LIBERADO.has(estado)) {
    return NextResponse.json({ error: "Plano necessário" }, { status: 403 })
  }

  const { mensagens, nomeNegocio } = await request.json()
  const lista = Array.isArray(mensagens) ? mensagens : []
  const ultimaPergunta = lista[lista.length - 1]?.content ?? ""

  const resultado = await responderPergunta({
    tipo: "suporte",
    canal: "suporte",
    pergunta: ultimaPergunta,
    mensagens: lista.map((m: { role: string; content: string }) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    })),
    accountId,
    contextoExtra: `O cliente atendido agora se chama: ${nomeNegocio ?? "cliente"}`,
  })

  return NextResponse.json({
    resposta: resultado.resposta,
    fonte: resultado.fonte,
  })
}
