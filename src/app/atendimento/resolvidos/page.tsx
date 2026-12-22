import { FilaChamadosShell } from "@/components/atendimento/fila-chamados-shell"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export default async function ResolvidosPage() {
  const session = await auth()

  const chamados = await prisma.chamado.findMany({
    where: {
      areaDestino: "SUPORTE",
      status: { in: ["RESOLVIDO", "FECHADO"] },
    },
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
    orderBy: { resolvidoEm: "desc" },
  })

  const profissionais = await prisma.profissionalPlataforma.findMany({
    where: { ativo: true, cargo: "SUPORTE" },
    select: { id: true, nome: true },
  })

  return (
    <FilaChamadosShell
      chamados={chamados}
      profissionais={profissionais}
      userRole={session!.user.role}
      titulo="Chamados resolvidos"
      mostrarAssumir={false}
      mostrarAtribuir={false}
    />
  )
}
