import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { revalidateUnidadePublicViews } from "@/lib/revalidate-unidade"
import { NextResponse } from "next/server"

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params
  const accountId = session.user.accountId

  const unidade = await prisma.unidade.findFirst({
    where: { id, accountId },
  })

  if (!unidade) {
    return NextResponse.json({ error: "Unidade não encontrada" }, { status: 404 })
  }

  if (!unidade.subdominioId) {
    return NextResponse.json(
      { error: "Esta unidade não está vinculada a um subdomínio." },
      { status: 400 },
    )
  }

  if (unidade.principal) {
    return NextResponse.json({ unidade }, { status: 200 })
  }

  const subdominioId = unidade.subdominioId

  await prisma.$transaction(async (tx) => {
    await tx.unidade.updateMany({
      where: { subdominioId, principal: true },
      data: { principal: false },
    })

    await tx.unidade.update({
      where: { id },
      data: { principal: true },
    })
  })

  const atualizada = await prisma.unidade.findUnique({
    where: { id },
    include: {
      subdominio: { select: { id: true, slug: true, nicho: true } },
    },
  })

  await revalidateUnidadePublicViews(accountId)

  return NextResponse.json({ unidade: atualizada })
}
