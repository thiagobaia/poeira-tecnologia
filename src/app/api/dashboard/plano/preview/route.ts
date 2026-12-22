import { auth } from "@/lib/auth"
import {
  calcularDiferencaUpgradeProporcional,
  classificarMudancaPlano,
  formatarDataCurtaBr,
  mensagemConfirmacaoDowngrade,
  podeMudarPlano,
} from "@/lib/mudanca-plano"
import { resolverPrecoVigente } from "@/lib/resolver-preco-vigente"
import { resolverEstadoContaCanonico } from "@/lib/estado-conta-canonico-server"
import { prisma } from "@/lib/prisma"
import { SubscriptionStatus } from "@/generated/prisma/client"
import { NextResponse } from "next/server"

/**
 * Preview da mudança de plano (upgrade/downgrade).
 * Body: { planId }
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const accountId = session.user.accountId
  const body = (await request.json().catch(() => ({}))) as { planId?: string }
  const planId = body.planId?.trim()
  if (!planId) {
    return NextResponse.json({ error: "Plano não informado." }, { status: 400 })
  }

  const resolvido = await resolverEstadoContaCanonico(accountId)
  if (!resolvido || !podeMudarPlano(resolvido.estado.estado)) {
    return NextResponse.json(
      { error: "Só é possível mudar de plano com assinatura ativa." },
      { status: 403 },
    )
  }

  const [sub, planoNovo] = await Promise.all([
    prisma.subscription.findFirst({
      where: { accountId, status: SubscriptionStatus.ATIVA },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        planId: true,
        renovaEm: true,
        proximaCobranca: true,
        metodoPagamento: true,
        upgradeParaPlanoId: true,
        proximoPlanoId: true,
        plan: {
          select: {
            id: true,
            nome: true,
            preco: true,
            precoPromocional: true,
            precoPromocionalInicio: true,
            precoPromocionalFim: true,
          },
        },
      },
    }),
    prisma.plan.findUnique({
      where: { id: planId },
      select: {
        id: true,
        nome: true,
        preco: true,
        ativo: true,
        oculto: true,
      },
    }),
  ])

  if (!sub) {
    return NextResponse.json(
      { error: "Nenhuma assinatura ativa encontrada." },
      { status: 400 },
    )
  }
  if (sub.upgradeParaPlanoId) {
    return NextResponse.json(
      { error: "Há um upgrade em processamento. Aguarde a confirmação." },
      { status: 409 },
    )
  }
  if (!planoNovo || !planoNovo.ativo || planoNovo.oculto) {
    return NextResponse.json(
      { error: "Plano não disponível." },
      { status: 404 },
    )
  }
  if (planoNovo.id === sub.planId) {
    return NextResponse.json(
      { error: "Este já é o seu plano atual." },
      { status: 400 },
    )
  }

  const [vigenteAtualPrev, vigenteNovoPrev] = await Promise.all([
    resolverPrecoVigente("PLANO", sub.plan),
    resolverPrecoVigente("PLANO", planoNovo),
  ])

  const tipo = classificarMudancaPlano(
    vigenteAtualPrev.precoFinal,
    vigenteNovoPrev.precoFinal,
  )
  if (tipo === "mesmo") {
    return NextResponse.json(
      { error: "Os planos têm o mesmo valor. Escolha outro." },
      { status: 400 },
    )
  }

  const vigenciaEm = sub.renovaEm ?? sub.proximaCobranca
  const diff =
    tipo === "upgrade"
      ? calcularDiferencaUpgradeProporcional({
          precoAtual: vigenteAtualPrev.precoFinal,
          precoNovo: vigenteNovoPrev.precoFinal,
          renovaEm: vigenciaEm,
        })
      : null

  const economiaMensal =
    tipo === "downgrade"
      ? Math.max(0, vigenteAtualPrev.precoFinal - vigenteNovoPrev.precoFinal)
      : null

  return NextResponse.json({
    tipo,
    subscriptionId: sub.id,
    metodoPagamento: sub.metodoPagamento,
    planoAtual: {
      id: sub.plan.id,
      nome: sub.plan.nome,
      preco: vigenteAtualPrev.precoFinal,
    },
    planoNovo: {
      id: planoNovo.id,
      nome: planoNovo.nome,
      preco: vigenteNovoPrev.precoFinal,
    },
    vigenciaEm: vigenciaEm?.toISOString() ?? null,
    vigenciaEmFmt: formatarDataCurtaBr(vigenciaEm),
    diferencaProporcional: diff?.diferencaProporcional ?? null,
    diasRestantes: diff?.diasRestantes ?? null,
    gratuito: diff?.gratuito ?? false,
    economiaMensal,
    mensagemDowngrade:
      tipo === "downgrade"
        ? mensagemConfirmacaoDowngrade({
            planoAtualNome: sub.plan.nome,
            planoNovoNome: planoNovo.nome,
            vigenciaEm,
          })
        : null,
    temDowngradeAgendado: Boolean(sub.proximoPlanoId),
  })
}
