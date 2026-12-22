/** Reserva segura o estoque: o que está reservado não pode ser prometido de novo. */
import "server-only";

import type { Prisma, ReservaProduto } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type Banco = Prisma.TransactionClient | typeof prisma;
const DE_PE = { in: ["PENDENTE" as const, "CONFIRMADA" as const] };

/** Quantas unidades estão reservadas e ainda não foram retiradas, por produto. */
export async function reservadoPorProduto(db: Banco, produtoIds: string[]) {
  const g = await db.reservaProduto.groupBy({ by: ["produtoId"], where: { produtoId: { in: produtoIds }, status: DE_PE }, _sum: { quantidade: true } });
  return new Map(g.map((x) => [x.produtoId, x._sum.quantidade ?? 0]));
}

export async function criarReserva(
  dados: Omit<Prisma.ReservaProdutoUncheckedCreateInput, "status" | "quantidade"> & { quantidade: number },
): Promise<{ ok: true; reserva: ReservaProduto } | { ok: false; erro: string }> {
  return prisma.$transaction(async (tx) => {
    // Trava o produto: dois pedidos ao mesmo tempo não levam a última unidade.
    await tx.$queryRaw`SELECT id FROM produtos WHERE id = ${dados.produtoId} FOR UPDATE`;
    const variacaoId = dados.variacaoId ?? null;
    const alvo = variacaoId
      ? await tx.produtoVariacao.findFirst({ where: { id: variacaoId, produtoId: dados.produtoId }, select: { estoque: true } })
      : await tx.produto.findUnique({ where: { id: dados.produtoId }, select: { estoque: true } });
    if (!alvo) return { ok: false as const, erro: "Produto não encontrado." };
    const { _sum } = await tx.reservaProduto.aggregate({ where: { produtoId: dados.produtoId, variacaoId, status: DE_PE }, _sum: { quantidade: true } });
    const livres = Math.max(0, alvo.estoque - (_sum.quantidade ?? 0));
    if (livres < dados.quantidade) {
      return { ok: false as const, erro: livres ? `Só tem ${livres} livre${livres > 1 ? "s" : ""}: o resto está reservado ou acabou.` : "Não tem nenhum livre: acabou ou está tudo reservado." };
    }
    return { ok: true as const, reserva: await tx.reservaProduto.create({ data: { ...dados, status: "PENDENTE" } }) };
  });
}
