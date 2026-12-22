import { CargoPlataforma } from "@/generated/prisma/client"
import { requireSuperAdminAction } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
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
  const { nome, cargo, ativo, novaSenha } = await request.json()

  const profissional = await prisma.profissionalPlataforma.findUnique({
    where: { id },
    include: { user: true },
  })

  if (!profissional) {
    return NextResponse.json({ error: "Não encontrado." }, { status: 404 })
  }

  await prisma.profissionalPlataforma.update({
    where: { id },
    data: {
      ...(nome && { nome }),
      ...(cargo && Object.values(CargoPlataforma).includes(cargo) && { cargo }),
      ...(ativo !== undefined && { ativo }),
    },
  })

  if (nome) {
    await prisma.user.update({
      where: { id: profissional.userId },
      data: { nome },
    })
  }

  if (novaSenha) {
    if (novaSenha.length < 8) {
      return NextResponse.json({ error: "Mínimo 8 caracteres." }, { status: 400 })
    }
    const hash = await bcrypt.hash(novaSenha, 12)
    await prisma.user.update({
      where: { id: profissional.userId },
      data: { senha: hash },
    })
  }

  return NextResponse.json({ message: "Atualizado com sucesso!" })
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

  const profissional = await prisma.profissionalPlataforma.findUnique({ where: { id } })
  if (!profissional) {
    return NextResponse.json({ error: "Não encontrado." }, { status: 404 })
  }

  await prisma.user.delete({ where: { id: profissional.userId } })

  return NextResponse.json({ message: "Profissional excluído." })
}
