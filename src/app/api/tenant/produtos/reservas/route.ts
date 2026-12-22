import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { getUnidadeIdForCreate, buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { prisma } from "@/lib/prisma";
import {
  aplicarSaidaEstoque,
  atualizarDestaqueMaisVendido,
} from "@/lib/produtos-server";
import { calcPrecoAtual } from "@/lib/produtos-helpers";
import { criarReserva } from "@/lib/reservas-produto";
import { NextResponse } from "next/server";
import type { ReservaStatus } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { scopeId, scopeType } = await resolveQueryScope(auth.account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const reservas = await prisma.reservaProduto.findMany({
    where: { produto: scopeWhere },
    include: {
      produto: { select: { nome: true, foto: true, precoVenda: true, precoPromo: true, promoInicio: true, promoFim: true } },
    },
    orderBy: [{ status: "asc" }, { criadoEm: "desc" }],
  });

  const variacaoIds = reservas
    .map((r) => r.variacaoId)
    .filter((id): id is string => Boolean(id));

  const variacoes =
    variacaoIds.length > 0
      ? await prisma.produtoVariacao.findMany({
          where: { id: { in: variacaoIds } },
          select: { id: true, nome: true },
        })
      : [];

  const variacaoMap = new Map(variacoes.map((v) => [v.id, v.nome]));

  const pendentes = reservas.filter((r) => r.status === "PENDENTE").length;

  return NextResponse.json({
    reservas: reservas.map((r) => ({
      id: r.id,
      produtoId: r.produtoId,
      produtoNome: r.produto.nome,
      produtoFoto: r.produto.foto,
      variacaoId: r.variacaoId,
      variacaoNome: r.variacaoId ? variacaoMap.get(r.variacaoId) ?? null : null,
      clienteId: r.clienteId,
      clienteNome: r.clienteNome,
      clienteTelefone: r.clienteTelefone,
      quantidade: r.quantidade,
      dataPrevista: r.dataPrevista?.toISOString() ?? null,
      status: r.status,
      observacao: r.observacao,
      criadoEm: r.criadoEm.toISOString(),
      precoAtual: calcPrecoAtual(r.produto),
    })),
    pendentes,
  });
}

export async function POST(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const produtoId = typeof body.produtoId === "string" ? body.produtoId : "";
  const quantidade = Number(body.quantidade ?? 1);
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 9999) {
    return NextResponse.json({ error: "Quantidade inválida." }, { status: 400 });
  }

  if (!produtoId) {
    return NextResponse.json({ error: "Produto é obrigatório." }, { status: 400 });
  }

  const { scopeId, scopeType } = await resolveQueryScope(auth.account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const produto = await prisma.produto.findFirst({
    where: { id: produtoId, ...scopeWhere, ativo: true },
  });

  if (!produto) {
    return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  }

  const r = await criarReserva({
      accountId: auth.account.id,
      produtoId,
      variacaoId: typeof body.variacaoId === "string" ? body.variacaoId || null : null,
      clienteId: typeof body.clienteId === "string" ? body.clienteId || null : null,
      clienteNome: typeof body.clienteNome === "string" ? body.clienteNome.trim() || null : null,
      clienteTelefone:
        typeof body.clienteTelefone === "string" ? body.clienteTelefone.trim() || null : null,
      quantidade,
      dataPrevista: body.dataPrevista ? new Date(String(body.dataPrevista)) : null,
      observacao: typeof body.observacao === "string" ? body.observacao.trim() || null : null,
  });
  if (!r.ok) return NextResponse.json({ error: r.erro }, { status: 409 });

  return NextResponse.json({ reserva: { id: r.reserva.id, status: r.reserva.status } });
}

export async function PATCH(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id : "";
  const status = typeof body.status === "string" ? (body.status as ReservaStatus) : null;

  if (!id || !status) {
    return NextResponse.json({ error: "ID e status são obrigatórios." }, { status: 400 });
  }

  const { scopeId, scopeType } = await resolveQueryScope(auth.account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const reserva = await prisma.reservaProduto.findFirst({
    where: { id, produto: scopeWhere },
    include: { produto: true },
  });

  if (!reserva) {
    return NextResponse.json({ error: "Reserva não encontrada." }, { status: 404 });
  }

  try {
    if (status === "RETIRADA" && reserva.status !== "RETIRADA") {
      const precoUnitario = calcPrecoAtual(reserva.produto);
      const total = reserva.quantidade * precoUnitario;

      const [unidadeId, variacao] = await Promise.all([
        getUnidadeIdForCreate(auth.account.id),
        reserva.variacaoId
          ? prisma.produtoVariacao.findFirst({
              where: { id: reserva.variacaoId, produtoId: reserva.produtoId },
              select: { nome: true },
            })
          : null,
      ]);

      await prisma.$transaction(async (tx) => {
        const venda = await tx.vendaProduto.create({
          data: {
            accountId: auth.account.id,
            produtoId: reserva.produtoId,
            variacaoId: reserva.variacaoId,
            clienteId: reserva.clienteId,
            quantidade: reserva.quantidade,
            precoUnitario,
            precoCusto: reserva.produto.precoCusto,
            total,
          },
        });

        await aplicarSaidaEstoque(tx, {
          accountId: auth.account.id,
          produtoId: reserva.produtoId,
          variacaoId: reserva.variacaoId,
          quantidade: reserva.quantidade,
          motivo: "Retirada de reserva",
          vendaId: venda.id,
        });

        await tx.movimentoFinanceiro.create({
          data: {
            accountId: auth.account.id,
            unidadeId,
            tipo: "RECEITA",
            origem: "PRODUTO",
            tipoReceita: "PRODUTO",
            agendamentoId: null,
            profissionalId: null,
            descricao: `Venda — ${reserva.produto.nome}${variacao ? ` (${variacao.nome})` : ""}`,
            valor: total,
            data: new Date(),
            categoria: "Produto",
            observacao: reserva.clienteNome ? `Cliente: ${reserva.clienteNome}` : null,
          },
        });

        await tx.reservaProduto.update({
          where: { id },
          data: { status: "RETIRADA" },
        });
      });

      await atualizarDestaqueMaisVendido(scopeWhere);
    } else {
      await prisma.reservaProduto.update({
        where: { id },
        data: { status },
      });
    }

    return NextResponse.json({ success: true, status });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar reserva.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
