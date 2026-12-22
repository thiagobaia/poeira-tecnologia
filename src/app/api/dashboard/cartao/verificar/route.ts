import { auth } from "@/lib/auth"
import { mensagemErroMp, verificarCartaoSalvo } from "@/lib/mercadopago"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

/**
 * Verifica se o cartão salvo ainda gera token no MP — sem cobrar.
 */
export async function POST() {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const account = await prisma.account.findUnique({
    where: { id: session.user.accountId },
    select: { mpCustomerId: true, mpCardId: true },
  })

  if (!account?.mpCustomerId || !account.mpCardId) {
    return NextResponse.json(
      {
        ok: false,
        error: "Nenhum cartão cadastrado para verificar. Cadastre um cartão primeiro.",
      },
      { status: 400 },
    )
  }

  try {
    await verificarCartaoSalvo({
      customerId: account.mpCustomerId,
      cardId: account.mpCardId,
    })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[dashboard/cartao] Verificação falhou:", error)
    return NextResponse.json({
      ok: false,
      error:
        mensagemErroMp(error) ??
        "Não foi possível verificar o cartão. Tente cadastrá-lo de novo.",
    })
  }
}
