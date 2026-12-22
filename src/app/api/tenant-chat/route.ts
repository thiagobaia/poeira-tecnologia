import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { responderPergunta } from "@/lib/ia/responder"
import {
  estadoContaCanonico,
  type EstadoContaCanonico,
} from "@/lib/estado-conta-canonico"
import type { SubscriptionAcesso } from "@/lib/assinatura-acesso"
import { AJUDA_DO_ASSISTENTE, responderDoPainel } from "@/lib/ia/responder-do-painel"
import { NextResponse } from "next/server"

/** Alinhado ao layout tenant: ATIVO / CANCELADO_COM_ACESSO / PROVISORIO. */
// Teste grátis incluso: quem está testando é quem mais precisa de ajuda.
const CHAT_TENANT_LIBERADO: ReadonlySet<EstadoContaCanonico> = new Set([
  "TRIAL",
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

  if (!CHAT_TENANT_LIBERADO.has(estado)) {
    return NextResponse.json({ error: "Plano necessário" }, { status: 403 })
  }

  const { mensagens, nomeNegocio, nicho } = await request.json()
  const lista = Array.isArray(mensagens) ? mensagens : []
  const ultimaPergunta = lista[lista.length - 1]?.content ?? ""

  // Pergunta sobre os números do próprio negócio: responde com o dado de
  // verdade, com ou sem chave de IA ligada.
  const direta = await responderDoPainel(accountId, String(ultimaPergunta))
  if (direta) return NextResponse.json({ resposta: direta, fonte: "painel" })

  const resultado = await responderPergunta({
    tipo: "tenant",
    canal: "tenant",
    pergunta: ultimaPergunta,
    mensagens: lista.map((m: { role: string; content: string }) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    })),
    accountId,
    fallback: AJUDA_DO_ASSISTENTE,
    contextoExtra: `Contexto do negócio:\n- Nome: ${nomeNegocio ?? "negócio"}\n- Tipo: ${nicho?.toLowerCase() ?? "negócio local"}`,
  })

  return NextResponse.json({
    resposta: resultado.resposta,
    fonte: resultado.fonte,
  })
}
