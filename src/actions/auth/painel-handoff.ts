"use server";

import { auth } from "@/lib/auth";
import { criarPassePainel } from "@/lib/painel-handoff";
import { prisma } from "@/lib/prisma";
import { caminhoInternoSeguro } from "@/lib/redirect-interno";
import { buildTenantOrigin } from "@/lib/tenant";
import { headers } from "next/headers";

/**
 * Link pro painel no subdomínio da própria barbearia, já logado (passe de uso
 * único). Sem `tenantSlug`, usa o subdomínio da unidade principal da conta.
 * null = sem sessão, sem subdomínio, ou o slug não é da conta.
 */
export async function linkPainelNoSubdominio(
  tenantSlug?: string,
  destino = "/painel",
): Promise<string | null> {
  const session = await auth();
  const accountId = session?.user?.accountId;
  if (!session?.user?.id || !accountId) return null;

  const subdominio = tenantSlug
    ? await prisma.subdominio.findFirst({
        where: { slug: tenantSlug, accountId },
        select: { slug: true },
      })
    : await prisma.subdominio.findFirst({
        where: { accountId, unidades: { some: { principal: true, ativa: true } } },
        select: { slug: true },
      });
  if (!subdominio) return null;

  const host = (await headers()).get("host");
  const url = new URL("/entrar", buildTenantOrigin(subdominio.slug, host));
  url.searchParams.set("passe", criarPassePainel(session.user.id, subdominio.slug));
  url.searchParams.set("destino", caminhoInternoSeguro(destino) ?? "/painel");
  return url.toString();
}
