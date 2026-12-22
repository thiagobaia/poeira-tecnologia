import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin"
import { auth } from "@/lib/auth"
import { posAtivacaoAcreditada } from "@/lib/pos-ativacao-acreditada"
import { resolverProcessoAbertoComMp } from "@/lib/processo-financeiro/reconciliar-aberto-mp"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

/**
 * Reconcilia a tentativa em andamento via GET no Mercado Pago.
 * Usado pelo botão "Atualizar" no painel de pagamento em andamento.
 */
export async function POST() {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session)
  if (bloqueioAdmin) return bloqueioAdmin

  try {
    const resolvido = await resolverProcessoAbertoComMp(
      session.user.accountId,
    )

    if (resolvido.outcome === "ativado") {
      if (resolvido.ativou && resolvido.processo.subscriptionId) {
        const sub = await prisma.subscription.findUnique({
          where: { id: resolvido.processo.subscriptionId },
          select: { precoPagoNoMomento: true },
        })
        await posAtivacaoAcreditada({
          accountId: session.user.accountId,
          subscriptionId: resolvido.processo.subscriptionId,
          valorPago: Number(sub?.precoPagoNoMomento ?? 0),
          jaEstavaAtiva: resolvido.jaEstavaAtiva,
        })
      }
      return NextResponse.json({
        ativado: true,
        confirmado: true,
        paymentId: resolvido.paymentId,
        processo: resolvido.processo,
      })
    }

    if (
      resolvido.outcome === "liberado" ||
      resolvido.outcome === "sem_processo"
    ) {
      return NextResponse.json({
        liberado: true,
        processo:
          resolvido.outcome === "liberado" ? resolvido.processo : undefined,
      })
    }

    return NextResponse.json({
      emAndamento: true,
      processo: resolvido.processo,
    })
  } catch (err) {
    console.error("[checkout] Erro ao atualizar tentativa:", err)
    return NextResponse.json(
      { error: "Não foi possível atualizar o status. Tente novamente." },
      { status: 500 },
    )
  }
}
