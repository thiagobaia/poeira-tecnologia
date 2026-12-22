import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { auth } from "@/lib/auth"
import { resolverPrecoCheckout } from "@/lib/checkout-preco"
import { criarPreferencia } from "@/lib/mercadopago"
import { prisma } from "@/lib/prisma"
import { buscarPlanoCheckout } from "@/lib/plano-fundador"
import { NextResponse } from "next/server"

/**
 * Cria APENAS a Preference do Mercado Pago para renderizar o Brick de Pix/Boleto.
 * NÃO cria Subscription, NÃO cria claim, NÃO bloqueia o checkout.
 * A Subscription só nasce quando o cliente confirma o pagamento.
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  const { planId, cupom, codigoAfiliado } = await request.json()

  const plano = await buscarPlanoCheckout(planId, session.user.accountId)
  if (!plano) return NextResponse.json({ error: "Plano não encontrado" }, { status: 404 })

  const account = await prisma.account.findUnique({
    where: { id: session.user.accountId },
  })
  if (!account) return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 })

  let desconto = 0
  let cupomValidado: { codigo: string; desconto: { toString(): string } } | null = null

  if (cupom) {
    cupomValidado = await prisma.cupom.findFirst({
      where: {
        codigo: cupom.toUpperCase(),
        ativo: true,
        OR: [{ validade: null }, { validade: { gt: new Date() } }],
      },
      include: { afiliado: true },
    })

    if (cupomValidado) {
      desconto = Number(cupomValidado.desconto)
    }
  }

  const preco = await resolverPrecoCheckout(plano, desconto)
  const precoFinalArredondado = preco.precoComCupom

  if (codigoAfiliado && !account.afiliadoIndicadorId) {
    const afiliado = await prisma.afiliado.findUnique({
      where: { codigoIndicacao: codigoAfiliado.toUpperCase() },
    })
    if (afiliado && afiliado.email !== account.email) {
      await prisma.account.update({
        where: { id: account.id },
        data: {
          afiliadoIndicadorId: afiliado.id,
          cupomUsado: cupomValidado?.codigo ?? null,
          descontoAplicado: desconto > 0 ? desconto : null,
        },
      })
    }
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://poeira.tech"

  try {
    // Preference leve: external_reference sem subscriptionId (ainda não existe).
    const preference = await criarPreferencia({
      accountId: account.id,
      subscriptionId: "__pending__",
      planoNome: plano.nome,
      preco: precoFinalArredondado,
      conta: {
        email: account.email,
        nome: account.nome,
        cpf: account.cpf,
        telefone: account.telefone,
        cep: account.cep,
        logradouro: account.logradouro,
        numero: account.numero,
        createdAt: account.createdAt,
      },
      baseUrl,
    })

    if (!preference.id) {
      return NextResponse.json({ error: "Erro ao criar preferência." }, { status: 500 })
    }

    return NextResponse.json({
      preferenceId: preference.id,
      precoFinal: precoFinalArredondado,
      desconto,
      origemPreco: preco.origem,
      campanhaId: preco.campanhaId ?? null,
    })
  } catch (err) {
    console.error("[checkout] Erro ao criar preferência (leve):", err)
    return NextResponse.json({ error: "Erro ao iniciar checkout." }, { status: 500 })
  }
}
