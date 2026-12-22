"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

/**
 * Guia de primeira vez: grava que o dono já viu (concluiu ou pulou) o tour
 * do painel ou a dica do site público daquela unidade. Idempotente — só
 * preenche a data se ainda estiver vazia.
 */

export async function marcarTourPainelVisto(
  tenantSlug: string,
  unidadeId: string,
): Promise<void> {
  const { account } = await requireTenantUserAction(tenantSlug);
  await prisma.unidade.updateMany({
    where: { id: unidadeId, accountId: account.id, tourPainelVistoEm: null },
    data: { tourPainelVistoEm: new Date() },
  });
}

export async function marcarDicaSitePublicoVista(
  tenantSlug: string,
  unidadeId: string,
): Promise<void> {
  const { account } = await requireTenantUserAction(tenantSlug);
  await prisma.unidade.updateMany({
    where: {
      id: unidadeId,
      accountId: account.id,
      dicaSitePublicoVistaEm: null,
    },
    data: { dicaSitePublicoVistaEm: new Date() },
  });
}
