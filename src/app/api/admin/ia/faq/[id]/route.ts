import { requireSuperAdminAction } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params
  const { ativo } = await request.json()

  const faq = await prisma.iAFAQ.findUnique({ where: { id } })
  if (!faq) {
    return NextResponse.json({ error: "Não encontrado" }, { status: 404 })
  }

  await prisma.iAFAQ.update({
    where: { id },
    data: { ativo },
  })

  return NextResponse.json({ message: "FAQ atualizado!" })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params

  const faq = await prisma.iAFAQ.findUnique({ where: { id } })
  if (!faq) {
    return NextResponse.json({ error: "Não encontrado" }, { status: 404 })
  }

  await prisma.iAFAQ.delete({ where: { id } })

  return NextResponse.json({ message: "FAQ excluído!" })
}
