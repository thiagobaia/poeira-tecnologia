import "server-only";

import { AVALIACAO_PADRAO, LEMBRETE_PADRAO } from "@/lib/conversas/automaticas-texto";
import { prisma } from "@/lib/prisma";

export async function lerAutomaticas(unidadeId: string | null) {
  const [c, oficial] = unidadeId
    ? await Promise.all([
        prisma.tenantSiteConfig.findUnique({ where: { unidadeId }, select: { lembreteLigado: true, lembreteTexto: true, avaliacaoLigada: true, avaliacaoTexto: true, pixChave: true, pixNome: true } }),
        prisma.whatsappOficial.findUnique({ where: { unidadeId }, select: { ativo: true } }),
      ])
    : [null, null];
  return {
    lembreteLigado: c?.lembreteLigado ?? false,
    lembreteTexto: c?.lembreteTexto || LEMBRETE_PADRAO,
    avaliacaoLigada: c?.avaliacaoLigada ?? false,
    avaliacaoTexto: c?.avaliacaoTexto || AVALIACAO_PADRAO,
    pixChave: c?.pixChave ?? "",
    pixNome: c?.pixNome ?? "",
    /** Na API oficial a Meta só deixa mandar texto livre até 24 h depois da última mensagem do cliente. */
    apiOficial: Boolean(oficial?.ativo),
  };
}
