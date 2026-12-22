import "server-only";

import { AVALIACOES_CONFIG } from "@/lib/avaliacoes-config";
import type { AvaliacaoItem } from "@/actions/tenant/avaliacoes";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";

export { buildAvaliacoesListagemUrl } from "@/lib/avaliacoes-listagem-shared";

export type AvaliacoesListagemResult = {
  avaliacoes: AvaliacaoItem[];
  totalItems: number;
  totalPages: number;
  page: number;
  pageSize: number;
};

function mapAvaliacao(
  avaliacao: {
    id: string;
    autorNome: string;
    nota: number;
    comentario: string;
    resposta: string | null;
    visivel: boolean;
    origem: "APP" | "MANUAL";
    criadaEm: Date;
    cliente: { nome: string } | null;
  },
): AvaliacaoItem {
  return {
    id: avaliacao.id,
    autorNome: avaliacao.autorNome,
    nota: avaliacao.nota,
    comentario: avaliacao.comentario,
    resposta: avaliacao.resposta,
    visivel: avaliacao.visivel,
    origem: avaliacao.origem,
    criadaEm: avaliacao.criadaEm,
    clienteNome: avaliacao.cliente?.nome ?? null,
  };
}

export async function buscarAvaliacoesPaginadas(
  accountId: string,
  params: { page?: number } = {},
): Promise<AvaliacoesListagemResult> {
  const pageSize = AVALIACOES_CONFIG.PAGE_SIZE;
  const page = Math.max(1, params.page ?? 1);

  const { scopeId, scopeType } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [totalItems, avaliacoes] = await Promise.all([
    prisma.avaliacao.count({ where: scopeWhere }),
    prisma.avaliacao.findMany({
      where: scopeWhere,
      orderBy: { criadaEm: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        cliente: {
          select: { nome: true },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  return {
    avaliacoes: avaliacoes.map(mapAvaliacao),
    totalItems,
    totalPages,
    page: safePage,
    pageSize,
  };
}
