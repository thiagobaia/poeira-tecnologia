import { toDateKeyBR } from "@/lib/agenda-date";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { prisma } from "@/lib/prisma";
import {
  aplicarEntradaEstoque,
  atualizarDestaqueMaisVendido,
} from "@/lib/produtos-server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Desfaz uma venda de produto: apaga o registro, devolve o estoque e remove a
 * receita lançada junto. Só vale para vendas do dia — dias anteriores já podem
 * ter entrado em fechamento/comissão.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { id } = await context.params;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const venda = await prisma.vendaProduto.findFirst({
    where: { id, accountId: account.id, produto: scopeWhere },
    include: {
      agendamento: { select: { status: true, dataHoraInicio: true } },
    },
  });

  if (!venda) {
    return NextResponse.json({ error: "Venda não encontrada." }, { status: 404 });
  }

  const hoje = toDateKeyBR(new Date());
  if (toDateKeyBR(venda.vendidoEm) !== hoje) {
    return NextResponse.json(
      { error: "Só é possível desfazer vendas feitas hoje." },
      { status: 400 },
    );
  }
  if (
    venda.agendamento &&
    (toDateKeyBR(venda.agendamento.dataHoraInicio) !== hoje ||
      venda.agendamento.status === "CANCELADO" ||
      venda.agendamento.status === "FALTOU")
  ) {
    return NextResponse.json(
      { error: "Este atendimento não permite mais desfazer a venda." },
      { status: 400 },
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      // O POST grava `venda:{id}` na observação do lançamento.
      await tx.movimentoFinanceiro.deleteMany({
        where: {
          accountId: account.id,
          tipo: "RECEITA",
          origem: "PRODUTO",
          observacao: { contains: `venda:${venda.id}` },
        },
      });

      await aplicarEntradaEstoque(tx, {
        accountId: account.id,
        produtoId: venda.produtoId,
        variacaoId: venda.variacaoId,
        quantidade: venda.quantidade,
        tipo: "ENTRADA",
        motivo: "Venda desfeita",
      });

      await tx.vendaProduto.delete({ where: { id: venda.id } });
    });

    await atualizarDestaqueMaisVendido(scopeWhere);

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao desfazer venda.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
