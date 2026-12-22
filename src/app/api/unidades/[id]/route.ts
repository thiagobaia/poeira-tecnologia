import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { revalidateUnidadePublicViews } from "@/lib/revalidate-unidade"
import { NextResponse } from "next/server"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params
  const { nome, ativa } = await request.json()

  const unidade = await prisma.unidade.findFirst({
    where: { id, accountId: session.user.accountId },
  })

  if (!unidade) {
    return NextResponse.json({ error: "Unidade não encontrada" }, { status: 404 })
  }

  if (unidade.principal && ativa === false) {
    return NextResponse.json({ error: "Não é possível desativar a unidade principal." }, { status: 400 })
  }

  const updated = await prisma.unidade.update({
    where: { id },
    data: { nome, ativa },
  })

  await revalidateUnidadePublicViews(session.user.accountId)

  return NextResponse.json({ unidade: updated })
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { id } = await params
  const accountId = session.user.accountId

  let confirmacaoNome = ""
  try {
    const body = await request.json()
    confirmacaoNome =
      typeof body.confirmacaoNome === "string" ? body.confirmacaoNome.trim() : ""
  } catch {
    return NextResponse.json(
      { error: "Confirme digitando o nome da unidade." },
      { status: 400 },
    )
  }

  const unidade = await prisma.unidade.findFirst({
    where: { id, accountId },
  })

  if (!unidade) {
    return NextResponse.json({ error: "Unidade não encontrada" }, { status: 404 })
  }

  if (confirmacaoNome !== unidade.nome) {
    return NextResponse.json(
      { error: "O nome digitado não confere com o da unidade." },
      { status: 400 },
    )
  }

  // Cascade manual: várias FKs para Servico/Cliente/Profissional/Agendamento
  // são Restrict, então o delete direto da unidade estoura foreign key.
  // Removemos os dependentes em ordem, sempre limitados a esta unidade.
  try {
    await prisma.$transaction(
      async (tx) => {
        const idsDe = <T extends { id: string }>(linhas: T[]) =>
          linhas.map((linha) => linha.id)

        const servicoIds = idsDe(
          await tx.servico.findMany({
            where: { unidadeId: id },
            select: { id: true },
          }),
        )
        const profissionalIds = idsDe(
          await tx.profissional.findMany({
            where: { unidadeId: id },
            select: { id: true },
          }),
        )
        const clienteIds = idsDe(
          await tx.cliente.findMany({
            where: { unidadeId: id },
            select: { id: true },
          }),
        )
        const planoIds = idsDe(
          await tx.plano.findMany({
            where: { unidadeId: id },
            select: { id: true },
          }),
        )
        const produtoIds = idsDe(
          await tx.produto.findMany({
            where: {
              OR: [{ unidadeId: id }, { categoria: { unidadeId: id } }],
            },
            select: { id: true },
          }),
        )
        const agendamentoIds = idsDe(
          await tx.agendamento.findMany({
            where: {
              OR: [
                { unidadeId: id },
                { clienteId: { in: clienteIds } },
                { profissionalId: { in: profissionalIds } },
                { servicoId: { in: servicoIds } },
              ],
            },
            select: { id: true },
          }),
        )
        const assinaturaIds = idsDe(
          await tx.planoAssinatura.findMany({
            where: {
              OR: [
                { unidadeId: id },
                { clienteId: { in: clienteIds } },
                { planoId: { in: planoIds } },
              ],
            },
            select: { id: true },
          }),
        )

        await tx.planoUso.deleteMany({
          where: {
            OR: [
              { assinaturaId: { in: assinaturaIds } },
              { agendamentoId: { in: agendamentoIds } },
            ],
          },
        })
        await tx.vendaProduto.deleteMany({
          where: {
            OR: [
              { produtoId: { in: produtoIds } },
              { agendamentoId: { in: agendamentoIds } },
            ],
          },
        })
        await tx.reservaProduto.deleteMany({
          where: { produtoId: { in: produtoIds } },
        })
        await tx.movimentacaoEstoque.deleteMany({
          where: { produtoId: { in: produtoIds } },
        })
        await tx.movimentoFinanceiro.deleteMany({
          where: {
            OR: [
              { unidadeId: id },
              { agendamentoId: { in: agendamentoIds } },
              { profissionalId: { in: profissionalIds } },
              { contaRecorrente: { unidadeId: id } },
            ],
          },
        })
        await tx.agendamentoItem.deleteMany({
          where: {
            OR: [
              { agendamentoId: { in: agendamentoIds } },
              { servicoId: { in: servicoIds } },
              { planoAssinaturaId: { in: assinaturaIds } },
            ],
          },
        })
        await tx.portfolioItem.deleteMany({ where: { unidadeId: id } })
        await tx.anamneseResposta.deleteMany({ where: { unidadeId: id } })
        await tx.termoAceite.deleteMany({ where: { unidadeId: id } })
        await tx.avaliacao.deleteMany({
          where: {
            OR: [{ unidadeId: id }, { clienteId: { in: clienteIds } }],
          },
        })
        await tx.agendamento.deleteMany({ where: { id: { in: agendamentoIds } } })
        await tx.planoAssinatura.deleteMany({
          where: { id: { in: assinaturaIds } },
        })
        await tx.pacoteSessoes.deleteMany({
          where: {
            OR: [
              { unidadeId: id },
              { servicoId: { in: servicoIds } },
              { clienteId: { in: clienteIds } },
            ],
          },
        })
        await tx.servicoComboItem.deleteMany({
          where: {
            OR: [
              { comboServicoId: { in: servicoIds } },
              { servicoId: { in: servicoIds } },
            ],
          },
        })
        await tx.planoServico.deleteMany({
          where: {
            OR: [
              { planoId: { in: planoIds } },
              { servicoId: { in: servicoIds } },
            ],
          },
        })
        await tx.produto.deleteMany({ where: { id: { in: produtoIds } } })
        await tx.produtoCategoria.deleteMany({ where: { unidadeId: id } })
        await tx.plano.deleteMany({ where: { id: { in: planoIds } } })
        await tx.servico.deleteMany({ where: { id: { in: servicoIds } } })
        await tx.cliente.deleteMany({ where: { id: { in: clienteIds } } })
        await tx.profissional.deleteMany({
          where: { id: { in: profissionalIds } },
        })
        await tx.contaRecorrente.deleteMany({ where: { unidadeId: id } })

        const subdominioId = unidade.subdominioId

        if (unidade.principal && subdominioId) {
          const sucessora = await tx.unidade.findFirst({
            where: {
              accountId,
              subdominioId,
              id: { not: id },
            },
            orderBy: { createdAt: "asc" },
          })

          if (sucessora) {
            await tx.unidade.update({
              where: { id: sucessora.id },
              data: { principal: true },
            })
          }
        }

        await tx.unidade.delete({ where: { id } })

        if (subdominioId) {
          const restantes = await tx.unidade.count({
            where: { subdominioId },
          })

          if (restantes === 0) {
            await tx.subdominio.delete({ where: { id: subdominioId } })
          }
        }
      },
      { timeout: 60_000, maxWait: 20_000 },
    )
  } catch (error) {
    console.error("Falha ao excluir unidade:", error)
    return NextResponse.json(
      {
        error:
          "Não foi possível excluir a unidade. Nenhum dado foi removido — tente de novo em instantes.",
      },
      { status: 500 },
    )
  }

  await revalidateUnidadePublicViews(accountId)

  return NextResponse.json({ ok: true })
}
