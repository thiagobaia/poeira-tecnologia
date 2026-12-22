import "server-only";

import { auth } from "@/lib/auth";
import { criarPassePainel } from "@/lib/painel-handoff";
import { prisma } from "@/lib/prisma";
import { buildTenantOrigin } from "@/lib/tenant";

/**
 * Endereço que abre o painel de uma unidade já logado (passe de uso único).
 * Serve ao "Abrir painel" da conta e à troca de unidade no topo do painel.
 * null = sem sessão de dono, ou a unidade não é da conta.
 */
export async function urlAbrirUnidade(unidadeId: string, host: string | null): Promise<string | null> {
  const session = await auth();
  const userId = session?.user?.id;
  const accountId = session?.user?.accountId;
  if (!userId || !accountId || !unidadeId) return null;

  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId, ativa: true },
    select: { id: true, subdominio: { select: { slug: true } } },
  });
  const slug = unidade?.subdominio?.slug;
  if (!unidade || !slug) return null;

  const url = new URL("/entrar", buildTenantOrigin(slug, host));
  url.searchParams.set("passe", criarPassePainel(userId, slug));
  url.searchParams.set("destino", "/painel");
  url.searchParams.set("unidade", unidade.id);
  return url.toString();
}
