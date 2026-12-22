import { endOfDayBR, formatarHora, startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { getUnidadeIdForCreate, buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { prisma } from "@/lib/prisma";
import {
  aplicarSaidaEstoque,
  atualizarDestaqueMaisVendido,
} from "@/lib/produtos-server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { scopeId, scopeType } = await resolveQueryScope(auth.account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const { searchParams } = new URL(request.url);
  const hojeParam = searchParams.get("data");
  const hoje = hojeParam || toDateKeyBR(new Date());
  const inicio = startOfDayBR(hoje);
  const fim = endOfDayBR(hoje);

  const vendas = await prisma.vendaProduto.findMany({
    where: {
      produto: scopeWhere,
      vendidoEm: { gte: inicio, lte: fim },
    },
    include: {
      produto: { select: { nome: true } },
      agendamento: {
        include: {
          cliente: { select: { nome: true } },
        },
      },
    },
    orderBy: { vendidoEm: "desc" },
  });

  const clienteIds = vendas
    .filter((v) => v.clienteId && !v.agendamento)
    .map((v) => v.clienteId!);

  const clientes =
    clienteIds.length > 0
      ? await prisma.cliente.findMany({
          where: { id: { in: clienteIds }, accountId: auth.account.id },
          select: { id: true, nome: true },
        })
      : [];

  const clienteMap = new Map(clientes.map((c) => [c.id, c.nome]));

  return NextResponse.json({
    vendas: vendas.map((v) => ({
      id: v.id,
      produtoId: v.produtoId,
      produtoNome: v.produto.nome,
      quantidade: v.quantidade,
      precoUnitario: Number(v.precoUnitario),
      total: Number(v.total),
      clienteNome:
        v.agendamento?.cliente.nome ??
        (v.clienteId ? clienteMap.get(v.clienteId) ?? null : null),
      agendamentoId: v.agendamentoId,
      atendimentoLabel: v.agendamento
        ? `${formatarHora(v.agendamento.dataHoraInicio)} — ${v.agendamento.cliente.nome}`
        : null,
      horario: formatarHora(v.vendidoEm),
      vendidoEm: v.vendidoEm.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const produtoId = typeof body.produtoId === "string" ? body.produtoId : "";
  const quantidade = Number(body.quantidade ?? 1);
  const precoUnitario = Number(body.precoUnitario);
  const variacaoId =
    typeof body.variacaoId === "string" ? body.variacaoId || null : null;
  const agendamentoId =
    typeof body.agendamentoId === "string" ? body.agendamentoId || null : null;
  const clienteId =
    typeof body.clienteId === "string" ? body.clienteId || null : null;
  const clienteNome =
    typeof body.clienteNome === "string" ? body.clienteNome.trim() || null : null;
  const formaPagamento =
    typeof body.formaPagamento === "string" ? body.formaPagamento.slice(0, 30) || null : null;

  if (!produtoId) {
    return NextResponse.json({ error: "Produto é obrigatório." }, { status: 400 });
  }
  if (!Number.isFinite(quantidade) || quantidade < 1) {
    return NextResponse.json({ error: "Quantidade inválida." }, { status: 400 });
  }
  if (!Number.isFinite(precoUnitario) || precoUnitario < 0) {
    return NextResponse.json({ error: "Preço unitário inválido." }, { status: 400 });
  }

  const produto = await prisma.produto.findFirst({
    where: { id: produtoId, ...scopeWhere, ativo: true },
  });

  if (!produto) {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }

  const estoqueDisponivel = variacaoId
    ? (
        await prisma.produtoVariacao.findFirst({
          where: { id: variacaoId, produtoId },
        })
      )?.estoque ?? 0
    : produto.estoque;

  if (estoqueDisponivel < quantidade) {
    return NextResponse.json({ error: "Estoque insuficiente." }, { status: 400 });
  }

  const total = quantidade * precoUnitario;

  const [unidadeId, variacao, agendamento, cliente] = await Promise.all([
    getUnidadeIdForCreate(account.id),
    variacaoId
      ? prisma.produtoVariacao.findFirst({
          where: { id: variacaoId, produtoId },
          select: { nome: true },
        })
      : null,
    agendamentoId
      ? prisma.agendamento.findFirst({
          where: { id: agendamentoId, ...scopeWhere },
          select: { profissionalId: true },
        })
      : null,
    clienteId
      ? prisma.cliente.findFirst({
          where: { id: clienteId, accountId: account.id },
          select: { id: true },
        })
      : null,
  ]);

  if (agendamentoId && !agendamento) {
    return NextResponse.json({ error: "Agendamento inválido." }, { status: 400 });
  }
  if (clienteId && !cliente) {
    return NextResponse.json({ error: "Cliente inválido." }, { status: 400 });
  }

  try {
    const venda = await prisma.$transaction(async (tx) => {
      const created = await tx.vendaProduto.create({
        data: {
          accountId: account.id,
          produtoId,
          variacaoId,
          agendamentoId: agendamento ? agendamentoId : null,
          clienteId: cliente ? clienteId : null,
          quantidade,
          precoUnitario,
          precoCusto: produto.precoCusto,
          total,
        },
      });

      await aplicarSaidaEstoque(tx, {
        accountId: account.id,
        produtoId,
        variacaoId,
        quantidade,
        motivo: agendamentoId
          ? "Venda vinculada ao atendimento"
          : clienteNome
            ? `Venda avulsa — ${clienteNome}`
            : "Venda avulsa",
        vendaId: created.id,
      });

      await tx.movimentoFinanceiro.create({
        data: {
          accountId: account.id,
          unidadeId,
          tipo: "RECEITA",
          origem: "PRODUTO",
          tipoReceita: "PRODUTO",
          agendamentoId: agendamento ? agendamentoId : null,
          profissionalId: agendamento?.profissionalId ?? null,
          descricao: `Venda — ${produto.nome}${variacao ? ` (${variacao.nome})` : ""}`,
          valor: total,
          data: new Date(),
          categoria: "Produto",
          formaPagamento,
          // Mesmo padrão do plano (`|assinatura:{id}`): o model não tem campo
          // de referência, e o desfazer venda localiza o lançamento por aqui.
          observacao: clienteNome
            ? `Cliente: ${clienteNome}|venda:${created.id}`
            : `venda:${created.id}`,
        },
      });

      return created;
    });

    await atualizarDestaqueMaisVendido(scopeWhere);

    return NextResponse.json({
      venda: {
        id: venda.id,
        produtoId: venda.produtoId,
        quantidade: venda.quantidade,
        total: Number(venda.total),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao registrar venda.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
