import { lookupTenantAccount } from "@/lib/tenant-auth";
import { prisma } from "@/lib/prisma";
import type { ScopeWhere } from "@/lib/unidade-scope";
import { tenantAcessoPermitidoPorAssinatura } from "@/lib/assinatura-acesso-server";
import { demoExpirada } from "@/lib/contato-frio";

export type StoreTenantContext = {
  accountId: string;
  accountNome: string;
  unidadeId: string | null;
  nicho: string | null;
  scopeWhere: ScopeWhere;
  /** Demo do contato frio: agendamento simulado, nada gravado. */
  isDemo: boolean;
};

/**
 * Resolve conta + unidade para APIs públicas da storefront (sem login).
 * `unidadeId` opcional no query; senão usa unidade principal do subdomínio.
 */
export async function resolveStoreTenant(
  slug: string,
  unidadeIdParam?: string | null,
): Promise<StoreTenantContext | null> {
  const lookup = await lookupTenantAccount(slug);
  if (!lookup) return null;

  // Demo: no ar sem plano enquanto não expira (o proxy já mostra "indisponível").
  if (lookup.account.isDemo) {
    if (demoExpirada(lookup.account)) return null;
  } else {
    const acesso = await tenantAcessoPermitidoPorAssinatura(
      lookup.account.id,
      lookup.account.status,
    );
    if (!acesso.permitido) return null;
  }

  let unidadeId: string | null = null;
  let nicho: string | null = null;

  if (unidadeIdParam) {
    const unidade = await prisma.unidade.findFirst({
      where: {
        id: unidadeIdParam,
        accountId: lookup.account.id,
        ativa: true,
      },
      select: { id: true, nicho: true },
    });
    unidadeId = unidade?.id ?? null;
    nicho = unidade?.nicho ?? null;
  }

  if (!unidadeId) {
    unidadeId = lookup.unidade?.id ?? null;
    nicho = lookup.unidade?.nicho ?? nicho;
  }

  if (!unidadeId) {
    const principal = await prisma.unidade.findFirst({
      where: { accountId: lookup.account.id, ativa: true, principal: true },
      select: { id: true, nicho: true },
    });
    unidadeId = principal?.id ?? null;
    nicho = principal?.nicho ?? nicho;
  }

  if (unidadeId && !nicho) {
    const unidade = await prisma.unidade.findFirst({
      where: { id: unidadeId, accountId: lookup.account.id },
      select: { nicho: true },
    });
    nicho = unidade?.nicho ?? null;
  }

  const scopeWhere: ScopeWhere = unidadeId
    ? { unidadeId }
    : { accountId: lookup.account.id };

  return {
    accountId: lookup.account.id,
    accountNome: lookup.account.nome,
    unidadeId,
    nicho,
    scopeWhere,
    isDemo: lookup.account.isDemo,
  };
}
