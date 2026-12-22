import { requireSuperAdminAction } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params
  const { atendenteId } = await request.json()

  if (!atendenteId) {
    return NextResponse.json(
      { error: "Atendente obrigatório." },
      { status: 400 },
    )
  }

  await prisma.chamado.update({
    where: { id },
    data: { atendenteId, status: "EM_ATENDIMENTO" },
  })

  return NextResponse.json({ ok: true })
}
