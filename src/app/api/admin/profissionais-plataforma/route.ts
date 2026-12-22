import { CargoPlataforma } from "@/generated/prisma/client"
import { requireSuperAdminAction } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    await requireSuperAdminAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const profissionais = await prisma.profissionalPlataforma.findMany({
    include: { user: { select: { email: true, createdAt: true } } },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json({ profissionais })
}

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { nome, email, cargo, senha } = await request.json()

  if (!nome?.trim() || !email?.trim() || !senha?.trim()) {
    return NextResponse.json(
      { error: "Nome, e-mail e senha são obrigatórios." },
      { status: 400 },
    )
  }

  const emailNorm = email.trim().toLowerCase()

  const existente = await prisma.user.findUnique({
    where: { email: emailNorm },
  })
  if (existente) {
    return NextResponse.json(
      { error: "E-mail já cadastrado." },
      { status: 409 },
    )
  }

  const cargoValido =
    cargo && Object.values(CargoPlataforma).includes(cargo)
      ? cargo
      : CargoPlataforma.SUPORTE

  const senhaHash = await bcrypt.hash(senha, 12)

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        nome,
        email: emailNorm,
        senha: senhaHash,
        role: "ATENDENTE",
      },
    })
    await tx.profissionalPlataforma.create({
      data: {
        userId: user.id,
        nome,
        email: emailNorm,
        cargo: cargoValido,
        ativo: true,
      },
    })
  })

  return NextResponse.json({ message: "Profissional criado com sucesso!" })
}
