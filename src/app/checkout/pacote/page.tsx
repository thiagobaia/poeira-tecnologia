import { chave } from "@/lib/chaves";
import { CheckoutHeader } from "@/components/checkout/checkout-header"
import {
  CheckoutPacoteShell,
  type CheckoutPacoteInfo,
} from "@/components/checkout/checkout-pacote-shell"
import { SubscriptionStatus } from "@/generated/prisma/client"
import { auth } from "@/lib/auth"
import { valorMensalConta } from "@/lib/conta-valor"
import { formatarDataCurtaBr } from "@/lib/mudanca-plano"
import {
  avaliarElegibilidadePacotesDaConta,
} from "@/lib/pacotes-elegibilidade-server"
import {
  calcularValorProporcionalPacote,
  somarValorProporcionalPacotes,
} from "@/lib/pacotes-proporcional"
import { prisma } from "@/lib/prisma"
import { getSiteConfig, resolveSiteBrandLogos } from "@/lib/site-config"
import { redirect } from "next/navigation"

/**
 * Query: itens=pacoteId:qtd,pacoteId:qtd
 * Ex.: /checkout/pacote?itens=abc:1,def:2
 */
function parseItensParam(raw: string | undefined): { pacoteId: string; quantidade: number }[] {
  if (!raw?.trim()) return []
  const out: { pacoteId: string; quantidade: number }[] = []
  for (const part of raw.split(",")) {
    const [id, qRaw] = part.split(":")
    const pacoteId = (id ?? "").trim()
    if (!pacoteId) continue
    const quantidade = Math.max(1, Math.floor(Number(qRaw) || 1))
    out.push({ pacoteId, quantidade })
  }
  return out
}

export default async function CheckoutPacotePage({
  searchParams,
}: {
  searchParams: Promise<{ itens?: string }>
}) {
  const { itens: itensRaw } = await searchParams
  const session = await auth()

  if (!session?.user?.accountId) {
    const qs = itensRaw ? `?itens=${encodeURIComponent(itensRaw)}` : ""
    redirect(`/login?redirect=/checkout/pacote${qs}`)
  }

  const accountId = session.user.accountId
  const itensReq = parseItensParam(itensRaw)
  if (itensReq.length === 0) {
    redirect("/dashboard?aba=pacotes")
  }

  const elegibilidade = await avaliarElegibilidadePacotesDaConta(accountId)
  if (!elegibilidade.elegivel) {
    redirect("/dashboard?aba=pacotes")
  }

  const pacoteIds = [...new Set(itensReq.map((i) => i.pacoteId))]
  const [account, subscription, pacotes, valorMensal, logos] = await Promise.all([
    prisma.account.findUnique({
      where: { id: accountId },
      select: { id: true, email: true, cpf: true },
    }),
    prisma.subscription.findFirst({
      where: { accountId, status: SubscriptionStatus.ATIVA },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        renovaEm: true,
        proximaCobranca: true,
        plan: { select: { id: true, nome: true, preco: true } },
      },
    }),
    prisma.pacote.findMany({
      where: { id: { in: pacoteIds }, ativo: true },
      select: { id: true, nome: true, preco: true, tipo: true },
    }),
    valorMensalConta(accountId),
    resolveSiteBrandLogos(await getSiteConfig()),
  ])

  if (!account || !subscription) {
    redirect("/dashboard?aba=pacotes")
  }
  if (pacotes.length !== pacoteIds.length) {
    redirect("/dashboard?aba=pacotes")
  }

  const pacotePorId = new Map(pacotes.map((p) => [p.id, p]))
  const vigenciaEm = subscription.renovaEm ?? subscription.proximaCobranca
  const agora = new Date()

  const itensInfo = itensReq.map((req) => {
    const p = pacotePorId.get(req.pacoteId)!
    const qtd =
      p.tipo === "TEMAS" || p.tipo === "PALETAS" ? 1 : req.quantidade
    const prop = calcularValorProporcionalPacote(
      Number(p.preco) * qtd,
      agora,
      vigenciaEm,
    )
    return {
      pacoteId: p.id,
      nome: p.nome,
      quantidade: qtd,
      precoMensal: Number(p.preco),
      valorProporcional: prop.valorProporcional,
    }
  })

  const soma = somarValorProporcionalPacotes(
    itensInfo.map((i) => ({
      valorMensal: i.precoMensal,
      quantidade: i.quantidade,
    })),
    agora,
    vigenciaEm,
  )

  const mpPublicKey = chave("NEXT_PUBLIC_MP_PUBLIC_KEY")?.trim()
  if (!mpPublicKey) {
    redirect("/dashboard?aba=pacotes")
  }

  const compra: CheckoutPacoteInfo = {
    subscriptionId: subscription.id,
    itens: itensInfo,
    valorProporcional: soma.valorProporcional,
    valorMensalAcrescimo: soma.valorMensal,
    valorMensalAtual: valorMensal.total,
    valorMensalNovo: valorMensal.total + soma.valorMensal,
    diasRestantes: soma.diasRestantes,
    renovaEm: vigenciaEm?.toISOString() ?? null,
    renovaEmFmt: formatarDataCurtaBr(vigenciaEm),
    planoNome: subscription.plan.nome,
  }

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <CheckoutHeader logos={logos} voltarHref="/dashboard?aba=pacotes" />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <CheckoutPacoteShell
          compra={compra}
          accountEmail={account.email}
          accountCpf={account.cpf}
          mpPublicKey={mpPublicKey}
        />
      </main>
    </div>
  )
}
