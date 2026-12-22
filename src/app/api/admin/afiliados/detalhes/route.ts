import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id obrigatório." }, { status: 400 });
  }

  const afiliado = await prisma.afiliado.findUnique({
    where: { id },
    include: {
      user: { select: { email: true, createdAt: true } },
      indicacoes: {
        select: {
          id: true,
          nome: true,
          email: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      },
      saques: {
        orderBy: { solicitadoEm: "desc" },
        select: {
          id: true,
          valorSolicitado: true,
          valorLiquido: true,
          status: true,
          pixChave: true,
          pixTipo: true,
          solicitadoEm: true,
          pagoEm: true,
        },
      },
      comissoes: {
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          tipoOrigem: true,
          origemId: true,
          valorPago: true,
          valorComissao: true,
          percentualComissao: true,
          status: true,
          mesReferencia: true,
          anoReferencia: true,
          createdAt: true,
          pagoEm: true,
          account: { select: { nome: true, email: true } },
        },
      },
    },
  });

  if (!afiliado) {
    return NextResponse.json({ error: "Não encontrado." }, { status: 404 });
  }

  return NextResponse.json({
    afiliado: {
      id: afiliado.id,
      nome: afiliado.nome,
      email: afiliado.email,
      telefone: afiliado.telefone,
      pixChave: afiliado.pixChave,
      pixTipo: afiliado.pixTipo,
      nivel: afiliado.nivel,
      status: afiliado.status,
      codigoIndicacao: afiliado.codigoIndicacao,
      linkIndicacao: afiliado.linkIndicacao,
      totalCadastros: afiliado.totalCadastros,
      totalClientesAtivos: afiliado.totalClientesAtivos,
      totalComissaoPaga: afiliado.totalComissaoPaga.toString(),
      totalComissaoPendente: afiliado.totalComissaoPendente.toString(),
      totalComissaoDisponivel: afiliado.totalComissaoDisponivel.toString(),
      criadoEm: afiliado.createdAt.toISOString(),
      indicacoes: afiliado.indicacoes.map((i) => ({
        id: i.id,
        nome: i.nome,
        email: i.email,
        status: i.status,
        criadoEm: i.createdAt.toISOString(),
      })),
      saques: afiliado.saques.map((s) => ({
        id: s.id,
        valorSolicitado: s.valorSolicitado.toString(),
        valorLiquido: s.valorLiquido.toString(),
        status: s.status,
        pixChave: s.pixChave,
        pixTipo: s.pixTipo,
        solicitadoEm: s.solicitadoEm.toISOString(),
        pagoEm: s.pagoEm?.toISOString() ?? null,
      })),
      comissoes: afiliado.comissoes.map((c) => ({
        id: c.id,
        tipoOrigem: c.tipoOrigem,
        origemId: c.origemId,
        valorPago: c.valorPago.toString(),
        valorComissao: c.valorComissao.toString(),
        percentualComissao: c.percentualComissao.toString(),
        status: c.status,
        mesReferencia: c.mesReferencia,
        anoReferencia: c.anoReferencia,
        criadoEm: c.createdAt.toISOString(),
        pagoEm: c.pagoEm?.toISOString() ?? null,
        contaNome: c.account.nome,
        contaEmail: c.account.email,
      })),
    },
  });
}
