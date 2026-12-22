import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

/** Consome o overlay de boas-vindas (exibido uma vez após a 1ª ativação). */
export async function POST() {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const accountId = session.user.accountId

  await prisma.account.updateMany({
    where: {
      id: accountId,
      mostrarBoasVindas: true,
    },
    data: { mostrarBoasVindas: false },
  })

  // Contas antigas (backfill): ainda sem timestamp da 1ª ativação.
  await prisma.account.updateMany({
    where: {
      id: accountId,
      boasVindasVistaEm: null,
    },
    data: { boasVindasVistaEm: new Date() },
  })

  return NextResponse.json({ ok: true })
}
