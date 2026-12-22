import { ChamadoStatus } from "@/generated/prisma/client"
import {
  podeTransicionarStatus,
  timestampsParaStatus,
} from "@/lib/chamado-workflow"
import { requireSuperAdminOrAtendenteAction } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

const STATUS_VALIDOS = Object.values(ChamadoStatus)

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let session
  try {
    session = await requireSuperAdminOrAtendenteAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params
  const body = (await request.json().catch(() => ({}))) as { status?: string }
  const statusRaw = String(body.status ?? "").toUpperCase()

  if (!STATUS_VALIDOS.includes(statusRaw as ChamadoStatus)) {
    return NextResponse.json({ error: "Status inválido." }, { status: 400 })
  }
  const status = statusRaw as ChamadoStatus

  const chamado = await prisma.chamado.findUnique({ where: { id } })
  if (!chamado) {
    return NextResponse.json({ error: "Não encontrado" }, { status: 404 })
  }

  const isAdmin = session.user.role === "SUPER_ADMIN"
  if (!podeTransicionarStatus(chamado.status, status, { isAdmin })) {
    return NextResponse.json(
      {
        error: `Transição não permitida: ${chamado.status} → ${status}.`,
      },
      { status: 400 },
    )
  }

  await prisma.chamado.update({
    where: { id },
    data: {
      status,
      ...timestampsParaStatus(status),
    },
  })

  return NextResponse.json({ ok: true, status })
}
