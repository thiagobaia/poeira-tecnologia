import {
  AccountStatus,
  type Account,
  type Unidade,
} from "@/generated/prisma/client";
import { tenantAcessoPermitidoPorAssinatura } from "@/lib/assinatura-acesso-server";
import { prisma } from "@/lib/prisma";
import { isOnTenantHost } from "@/lib/tenant";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

const INVALID_CREDENTIALS_MESSAGE = "Credenciais inválidas";

export { INVALID_CREDENTIALS_MESSAGE };

export type TenantLookupResult = {
  account: Account;
  unidade: Unidade | null;
  subdominioId: string | null;
};

export async function lookupTenantAccount(
  slug: string,
): Promise<TenantLookupResult | null> {
  const subdominio = await prisma.subdominio.findUnique({
    where: { slug },
    include: {
      account: true,
      unidades: {
        where: { principal: true, ativa: true },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });

  // Subdomínio só de prévia (sem conta): o proxy serve a prévia.
  if (!subdominio?.account) {
    return null;
  }

  if (subdominio.account.excluida || subdominio.account.desativada) {
    return null;
  }

  // Fonte de verdade do nicho é o Subdominio (setado no cadastro por-slug).
  // Sobrescreve Account.nicho pra não vazar valor dessincronizado pra downstream.
  // Fallback pro Account.nicho apenas se o subdomínio não tiver nicho definido.
  const account = {
    ...subdominio.account,
    nicho: subdominio.nicho ?? subdominio.account.nicho,
  };

  return {
    account,
    unidade: subdominio.unidades[0] ?? null,
    subdominioId: subdominio.id,
  };
}

export async function getUnidadeAtiva(): Promise<string | null> {
  const headersList = await headers();
  const unidadeIdHeader = headersList.get("x-unidade-id");
  if (unidadeIdHeader) return unidadeIdHeader;

  return null;
}

export async function getUnidadePrincipal(
  accountId: string,
): Promise<string | null> {
  const unidade = await prisma.unidade.findFirst({
    where: { accountId, principal: true, ativa: true },
    select: { id: true },
  });
  return unidade?.id ?? null;
}

export async function resolveTenantAccount(tenantSlug: string) {
  const result = await lookupTenantAccount(tenantSlug);

  if (!result) {
    notFound();
  }

  // Demo do contato frio: no ar sem plano (expirada, o proxy já desvia).
  if (result.account.isDemo) return result.account;

  const acesso = await tenantAcessoPermitidoPorAssinatura(
    result.account.id,
    result.account.status,
  );

  if (!acesso.permitido) {
    notFound();
  }

  result.account.status = acesso.status;
  return result.account;
}

/**
 * Valida e-mail/senha e confirma que o usuário pertence à Account do subdomínio.
 * Retorna null em qualquer falha — mensagem genérica fica a cargo do chamador.
 */
export async function validateTenantCredentials(
  email: string,
  senha: string,
  tenantSlug: string,
) {
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail || !senha) {
    return null;
  }

  const result = await lookupTenantAccount(tenantSlug);
  const account = result?.account;

  if (!account) {
    return null;
  }

  const acesso = await tenantAcessoPermitidoPorAssinatura(
    account.id,
    account.status,
  );
  if (!acesso.permitido) {
    return null;
  }
  account.status = acesso.status;

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    return null;
  }

  if (user.excluido || user.desativado) {
    return null;
  }

  const senhaValida = await bcrypt.compare(senha, user.senha);

  if (!senhaValida) {
    return null;
  }

  if (user.accountId !== account.id) {
    return null;
  }

  return { user, account };
}

export function getTenantLoginPath(
  tenantSlug: string,
  headers: Headers,
  host: string | null,
): string {
  if (isOnTenantHost(host, headers, tenantSlug)) {
    return "/login";
  }

  return `/app/${tenantSlug}/login`;
}

export function getTenantPainelPath(
  tenantSlug: string,
  headers: Headers,
  host: string | null,
): string {
  if (isOnTenantHost(host, headers, tenantSlug)) {
    return "/painel";
  }

  return `/app/${tenantSlug}/painel`;
}

export function getTenantHomePath(
  tenantSlug: string,
  headers: Headers,
  host: string | null,
): string {
  if (isOnTenantHost(host, headers, tenantSlug)) {
    return "/";
  }

  return `/app/${tenantSlug}`;
}
