import { FilaChamadosShell } from "@/components/atendimento/fila-chamados-shell"
import { ChamadoStatus } from "@/generated/prisma/client"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"

export default async function MeusChamadosPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const profissional =
    session.user.role === "ATENDENTE"
      ? await prisma.profissionalPlataforma.findFirst({
          where: { userId: session.user.id },
        })
      : null

  if (session.user.role === "ATENDENTE" && !profissional) {
    return (
      <FilaChamadosShell
        chamados={[]}
        profissionais={[]}
        userRole={session.user.role}
        titulo="Meus chamados"
        mostrarAssumir={false}
      />
    )
  }

  const statusAtivos: ChamadoStatus[] = [
    ChamadoStatus.EM_ATENDIMENTO,
    ChamadoStatus.AGUARDANDO_CLIENTE,
  ]

  const where =
    session.user.role === "SUPER_ADMIN"
      ? {
          areaDestino: "SUPORTE" as const,
          atendenteId: { not: null },
          status: { in: statusAtivos },
        }
      : {
          areaDestino: "SUPORTE" as const,
          atendenteId: profissional!.id,
          status: { in: statusAtivos },
        }

  const chamados = await prisma.chamado.findMany({
    where,
    include: {
      account: { select: { nome: true, nicho: true, email: true } },
      atendente: { select: { nome: true, avatar: true } },
      _count: { select: { mensagens: true } },
      mensagens: {
        orderBy: { criadoEm: "desc" },
        take: 1,
        select: { conteudo: true, criadoEm: true, autorTipo: true },
      },
    },
    orderBy: [{ prioridade: "desc" }, { criadoEm: "asc" }],
  })

  const profissionais = await prisma.profissionalPlataforma.findMany({
    where: { ativo: true, cargo: "SUPORTE" },
    select: { id: true, nome: true },
  })

  return (
    <FilaChamadosShell
      chamados={chamados}
      profissionais={profissionais}
      userRole={session.user.role}
      titulo="Meus chamados"
      mostrarAssumir={false}
    />
  )
}
