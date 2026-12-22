import { ConversaAtendente } from "@/components/atendimento/conversa-atendente"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"

export default async function ConversaChamadoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) redirect("/login")

  const chamado = await prisma.chamado.findUnique({
    where: { id },
    include: {
      account: {
        select: { nome: true, email: true, nicho: true, status: true },
      },
      atendente: { select: { id: true, nome: true } },
      mensagens: {
        orderBy: { criadoEm: "asc" },
        include: { atendente: { select: { nome: true } } },
      },
    },
  })

  if (!chamado) redirect("/atendimento")

  const isDono = chamado.abertoPorUserId === session.user.id
  const isAreaSuporte = chamado.areaDestino === "SUPORTE"
  const isAdmin = session.user.role === "SUPER_ADMIN"

  if (!isDono && !isAreaSuporte && !isAdmin) {
    redirect("/atendimento")
  }

  const profissionalLogado =
    session.user.role === "ATENDENTE"
      ? await prisma.profissionalPlataforma.findFirst({
          where: { userId: session.user.id },
        })
      : null

  const modoSomenteLeitura = isDono && !isAreaSuporte && !isAdmin

  return (
    <ConversaAtendente
      chamado={chamado}
      profissionalId={profissionalLogado?.id ?? null}
      userRole={session.user.role}
      voltarHref="/atendimento"
      permitirEncaminhar={!modoSomenteLeitura}
      modoSomenteLeitura={modoSomenteLeitura}
    />
  )
}
