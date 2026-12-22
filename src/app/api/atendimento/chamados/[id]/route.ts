import {
  requireSuperAdminOrAtendenteAction,
} from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminOrAtendenteAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params

  const chamado = await prisma.chamado.findUnique({
    where: { id },
    include: {
      account: {
        select: { nome: true, email: true, nicho: true, status: true },
      },
      atendente: { select: { id: true, nome: true } },
    },
  })

  if (!chamado) {
    return NextResponse.json({ error: "Não encontrado" }, { status: 404 })
  }

  const mensagens = await prisma.chamadoMensagem.findMany({
    where: { chamadoId: id },
    orderBy: { criadoEm: "asc" },
    include: { atendente: { select: { nome: true } } },
  })

  // Abrir a conversa tira a bolinha de "esperando a equipe".
  const ultima = mensagens.at(-1)
  if (ultima && (!chamado.equipeLeuEm || chamado.equipeLeuEm < ultima.criadoEm)) {
    await prisma.chamado.update({ where: { id }, data: { equipeLeuEm: new Date() } })
  }

  return NextResponse.json({ chamado, mensagens })
}
