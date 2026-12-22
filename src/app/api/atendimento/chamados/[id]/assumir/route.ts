import {
  requireSuperAdminOrAtendenteAction,
} from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let session
  try {
    session = await requireSuperAdminOrAtendenteAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params

  const profissional = await prisma.profissionalPlataforma.findFirst({
    where: { userId: session.user.id },
  })

  if (!profissional) {
    return NextResponse.json(
      { error: "Profissional não encontrado." },
      { status: 400 },
    )
  }

  await prisma.chamado.update({
    where: { id },
    data: {
      atendenteId: profissional.id,
      status: "EM_ATENDIMENTO",
    },
  })

  return NextResponse.json({ ok: true })
}
