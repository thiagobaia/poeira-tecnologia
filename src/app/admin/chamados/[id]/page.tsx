import { AdminPageShell } from "@/components/admin/admin-page-shell"
import { ConversaAtendente } from "@/components/atendimento/conversa-atendente"
import { requireSuperAdmin } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"

export default async function AdminChamadoDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireSuperAdmin()
  const { id } = await params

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

  if (!chamado) redirect("/admin/chamados")

  let abertoPorProfissional: {
    nome: string
    cargo: string
  } | null = null

  if (chamado.abertoPorUserId) {
    abertoPorProfissional = await prisma.profissionalPlataforma.findFirst({
      where: { userId: chamado.abertoPorUserId },
      select: { nome: true, cargo: true },
    })
  }

  const profissionaisArea = await prisma.profissionalPlataforma.findMany({
    where: {
      ativo: true,
      OR: [{ cargo: chamado.areaDestino }, { cargo: "ADMIN" }],
    },
    select: { id: true, nome: true, cargo: true },
    orderBy: { nome: "asc" },
  })

  return (
    <AdminPageShell title="Chamado" description={chamado.titulo}>
      <ConversaAtendente
        chamado={{
          ...chamado,
          abertoPorProfissional,
        }}
        profissionalId={null}
        userRole="SUPER_ADMIN"
        voltarHref="/admin/chamados"
        permitirEncaminhar
        modoAdmin
        profissionaisAtribuicao={profissionaisArea}
      />
    </AdminPageShell>
  )
}
