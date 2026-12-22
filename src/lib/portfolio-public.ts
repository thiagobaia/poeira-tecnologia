import { isNichoEstetica } from "@/lib/nicho";
import type { PortfolioItemPublico } from "@/lib/portfolio";
import { prisma } from "@/lib/prisma";

export async function listarItensPortfolioPublicos(
  accountId: string,
  unidadeId: string | null,
): Promise<PortfolioItemPublico[]> {
  if (!unidadeId) return [];

  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId },
    select: { nicho: true },
  });
  if (!isNichoEstetica(unidade?.nicho)) return [];

  const itens = await prisma.portfolioItem.findMany({
    where: {
      accountId,
      unidadeId,
      publicoOnePage: true,
    },
    orderBy: [{ destaque: "desc" }, { ordem: "asc" }, { criadoEm: "desc" }],
    select: {
      id: true,
      titulo: true,
      descricao: true,
      fotoAntes: true,
      fotoDepois: true,
      servico: { select: { nome: true } },
      profissional: { select: { nome: true } },
    },
  });

  return itens.map((item) => ({
    id: item.id,
    titulo: item.titulo,
    descricao: item.descricao,
    fotoAntes: item.fotoAntes,
    fotoDepois: item.fotoDepois,
    servicoNome: item.servico?.nome ?? null,
    profissionalNome: item.profissional?.nome ?? null,
  }));
}
