import { AdminChamadosShell } from "@/components/admin/admin-chamados-shell"
import { AdminPageShell } from "@/components/admin/admin-page-shell"
import { requireSuperAdmin } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { esperaEquipe } from "@/lib/suporte-chamados"

export default async function AdminChamadosPage() {
  await requireSuperAdmin()

  const chamados = await prisma.chamado.findMany({
    include: {
      account: { select: { nome: true, nicho: true, email: true } },
      atendente: { select: { id: true, nome: true, cargo: true } },
      _count: { select: { mensagens: true } },
      mensagens: {
        orderBy: { criadoEm: "asc" },
        select: {
          conteudo: true,
          criadoEm: true,
          autorTipo: true,
        },
      },
    },
    orderBy: [{ status: "asc" }, { criadoEm: "desc" }],
  })

  const userIdsStaff = [
    ...new Set(
      chamados
        .map((c) => c.abertoPorUserId)
        .filter((id): id is string => Boolean(id)),
    ),
  ]

  const profissionaisAbertura =
    userIdsStaff.length > 0
      ? await prisma.profissionalPlataforma.findMany({
          where: { userId: { in: userIdsStaff } },
          select: { userId: true, nome: true, cargo: true },
        })
      : []

  const profissionalPorUserId = Object.fromEntries(
    profissionaisAbertura.map((p) => [p.userId, p]),
  )

  const profissionais = await prisma.profissionalPlataforma.findMany({
    where: { ativo: true },
    select: { id: true, nome: true, cargo: true },
    orderBy: [{ cargo: "asc" }, { nome: "asc" }],
  })

  const chamadosView = chamados.map((c) => {
    const prof = c.abertoPorUserId
      ? profissionalPorUserId[c.abertoPorUserId]
      : null
    const nomeAbridor =
      c.account?.nome ?? prof?.nome ?? c.abertoPor ?? "Desconhecido"
    const tipoAbridor = c.accountId ? "Cliente" : "Profissional"
    const primeiraResposta = c.mensagens.find((m) => m.autorTipo === "ATENDENTE")
    const ultimaMensagem = c.mensagens[c.mensagens.length - 1] ?? null

    return {
      id: c.id,
      titulo: c.titulo,
      nova: c.status !== "RESOLVIDO" && c.status !== "FECHADO" && esperaEquipe({ equipeLeuEm: c.equipeLeuEm, mensagens: c.mensagens.slice(-1) }),
      status: c.status,
      prioridade: c.prioridade,
      areaDestino: c.areaDestino,
      criadoEm: c.criadoEm,
      accountId: c.accountId,
      abertoPorUserId: c.abertoPorUserId,
      nomeAbridor,
      emailAbridor: c.account?.email ?? null,
      tipoAbridor,
      cargoAbridor: prof?.cargo ?? null,
      nicho: c.account?.nicho ?? null,
      atendente: c.atendente,
      _count: c._count,
      ultimaMensagem: ultimaMensagem
        ? { conteudo: ultimaMensagem.conteudo, criadoEm: ultimaMensagem.criadoEm }
        : null,
      tempoPrimeiraRespostaMs: primeiraResposta
        ? primeiraResposta.criadoEm.getTime() - c.criadoEm.getTime()
        : null,
    }
  })

  const abertosAtivos = chamados.filter(
    (c) =>
      c.status === "ABERTO" ||
      c.status === "EM_ATENDIMENTO" ||
      c.status === "AGUARDANDO_CLIENTE" ||
      c.status === "AGUARDANDO_INTERNO",
  )

  const temposResposta = chamadosView
    .map((c) => c.tempoPrimeiraRespostaMs)
    .filter((t): t is number => t != null && t >= 0)

  const tempoMedioHoras =
    temposResposta.length > 0
      ? temposResposta.reduce((a, b) => a + b, 0) /
        temposResposta.length /
        3_600_000
      : null

  const porArea: Record<string, number> = {}
  for (const c of abertosAtivos) {
    porArea[c.areaDestino] = (porArea[c.areaDestino] ?? 0) + 1
  }

  const stats = {
    abertos: chamados.filter((c) => c.status === "ABERTO").length,
    emAtendimento: chamados.filter((c) => c.status === "EM_ATENDIMENTO").length,
    aguardando: chamados.filter(
      (c) =>
        c.status === "AGUARDANDO_CLIENTE" ||
        c.status === "AGUARDANDO_INTERNO",
    ).length,
    resolvidos: chamados.filter(
      (c) => c.status === "RESOLVIDO" || c.status === "FECHADO",
    ).length,
    todos: chamados.length,
    semAtendente: abertosAtivos.filter((c) => !c.atendenteId).length,
    totalAbertosAtivos: abertosAtivos.length,
    tempoMedioHoras,
    porArea,
  }

  return (
    <AdminPageShell
      title="Central de Chamados"
      description="Todos os chamados de clientes e da equipe interna, em todas as áreas."
    >
      <AdminChamadosShell
        chamados={chamadosView}
        profissionais={profissionais}
        stats={stats}
      />
    </AdminPageShell>
  )
}
