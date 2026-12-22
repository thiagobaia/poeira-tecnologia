import { modulosEfetivos, type ModuloId } from "@/lib/modulos-unidade";
import { getUnidadePrincipal } from "@/lib/tenant-auth";
import { resolveTenantSlugFromRequest } from "@/lib/tenant-custom-domain";
import { UNIDADE_COOKIE_NAME } from "@/lib/unidade-cookie";
import { prisma } from "@/lib/prisma";
import { cookies, headers } from "next/headers";

export type ScopeWhere =
  | { unidadeId: string }
  | { accountId: string };

/**
 * Retorna o scopeId correto para queries:
 * - Se x-unidade-id estiver no header ou cookie plataforma_unidade_id → usa unidadeId
 * - Se não → busca unidade principal da account
 * - Fallback → usa accountId direto
 *
 * As queries devem usar:
 * scopeType === "unidade" → where: { unidadeId: scopeId }
 * scopeType === "account" → where: { accountId: scopeId }
 */
async function resolveUnidadeIdAtiva(accountId: string): Promise<string | null> {
  const headersList = await headers();
  const host = headersList.get("host");
  const tenantSlug = await resolveTenantSlugFromRequest(host, headersList);

  const unidadeIdHeader = headersList.get("x-unidade-id");
  const cookieStore = await cookies();
  const unidadeIdCookie = cookieStore.get(UNIDADE_COOKIE_NAME)?.value ?? null;
  const candidato = unidadeIdHeader ?? unidadeIdCookie;

  const filtroSubdominio = tenantSlug
    ? { subdominio: { slug: tenantSlug } }
    : {};

  if (candidato) {
    const unidade = await prisma.unidade.findFirst({
      where: { id: candidato, accountId, ativa: true, ...filtroSubdominio },
      select: { id: true },
    });
    if (unidade) return unidade.id;
  }

  if (tenantSlug) {
    const unidadeDoSubdominio = await prisma.unidade.findFirst({
      where: { accountId, ativa: true, subdominio: { slug: tenantSlug } },
      orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    return unidadeDoSubdominio?.id ?? null;
  }

  return null;
}

export async function resolveDisplayNomeFromCookie(
  accountId: string,
  accountNome: string,
): Promise<string> {
  const cookieStore = await cookies();
  const cookieUnidadeId = cookieStore.get(UNIDADE_COOKIE_NAME)?.value ?? null;

  if (!cookieUnidadeId) {
    return accountNome;
  }

  const headersList = await headers();
  const tenantSlug = await resolveTenantSlugFromRequest(
    headersList.get("host"),
    headersList,
  );

  const unidade = await prisma.unidade.findFirst({
    where: {
      id: cookieUnidadeId,
      accountId,
      ativa: true,
      ...(tenantSlug ? { subdominio: { slug: tenantSlug } } : {}),
    },
    select: { id: true, nome: true, nicho: true },
  });

  return unidade?.nome ?? accountNome;
}

export async function resolveQueryScope(accountId: string): Promise<{
  scopeId: string;
  scopeType: "unidade" | "account";
  unidadeId: string | null;
}> {
  const unidadeAtivaId = await resolveUnidadeIdAtiva(accountId);

  if (unidadeAtivaId) {
    return {
      scopeId: unidadeAtivaId,
      scopeType: "unidade",
      unidadeId: unidadeAtivaId,
    };
  }

  const unidadePrincipalId = await getUnidadePrincipal(accountId);

  if (unidadePrincipalId) {
    return {
      scopeId: unidadePrincipalId,
      scopeType: "unidade",
      unidadeId: unidadePrincipalId,
    };
  }

  return {
    scopeId: accountId,
    scopeType: "account",
    unidadeId: null,
  };
}

/** Retorna o where clause correto para Prisma */
export function buildScopeWhere(
  scopeId: string,
  scopeType: "unidade" | "account",
): ScopeWhere {
  if (scopeType === "unidade") {
    return { unidadeId: scopeId };
  }
  return { accountId: scopeId };
}

/** Para uso em server actions ao criar registros */
export async function getUnidadeIdForCreate(
  accountId: string,
): Promise<string | null> {
  const unidadeAtivaId = await resolveUnidadeIdAtiva(accountId);
  if (unidadeAtivaId) return unidadeAtivaId;
  return getUnidadePrincipal(accountId);
}

/** Where para modelos com dados legados sem unidadeId */
export function buildScopeWhereWithLegacy(
  accountId: string,
  scopeId: string,
  scopeType: "unidade" | "account",
) {
  if (scopeType === "account") {
    return { accountId: scopeId };
  }
  return {
    OR: [
      { unidadeId: scopeId },
      { unidadeId: null, accountId },
    ],
  };
}

/** Where para TenantSiteConfig / HorarioConfig por unidade */
export function buildUnidadeConfigWhere(unidadeId: string) {
  return { unidadeId };
}

/** Busca config da unidade pelo unidadeId (chave primária). */
export async function findUnidadeScopedConfig<T>(
  query: (where: { unidadeId: string }) => Promise<T | null>,
  unidadeId: string | null,
): Promise<T | null> {
  if (!unidadeId) return null;
  return query(buildUnidadeConfigWhere(unidadeId));
}

export async function getUnidadeNichoContext(accountId: string) {
  const { unidadeId } = await resolveQueryScope(accountId);
  if (!unidadeId) {
    return {
      unidadeId: null,
      nicho: null as string | null,
      subSegmento: null as string | null,
      modulos: null as ModuloId[] | null,
    };
  }

  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId },
    select: { nicho: true, subSegmento: true, modoOperacao: true, modulosAtivos: true },
  });

  return {
    unidadeId,
    nicho: unidade?.nicho ?? null,
    subSegmento: unidade?.subSegmento ?? null,
    /** Módulos ligados (null = unidade sem o mecanismo de módulos). */
    modulos: unidade ? modulosEfetivos(unidade) : null,
  };
}

/** Nome e nicho da unidade ativa (subdomínio / cookie / query), sem cair no nome da conta de outro nicho. */
export async function resolveDisplayUnidade(
  accountId: string,
  fallback: { nome: string; nicho: string; subSegmento?: string | null },
  unidadeIdParam?: string | null,
): Promise<{ nome: string; nicho: string; subSegmento: string | null }> {
  if (unidadeIdParam) {
    const unidade = await prisma.unidade.findFirst({
      where: { id: unidadeIdParam, accountId, ativa: true },
      select: { nome: true, nicho: true, subSegmento: true },
    });
    if (unidade) return unidade;
  }

  const { unidadeId } = await resolveQueryScope(accountId);
  if (unidadeId) {
    const unidade = await prisma.unidade.findUnique({
      where: { id: unidadeId },
      select: { nome: true, nicho: true, subSegmento: true },
    });
    if (unidade) {
      return {
        nome: unidade.nome,
        nicho: unidade.nicho,
        subSegmento: unidade.subSegmento,
      };
    }
  }

  return {
    nome: fallback.nome,
    nicho: fallback.nicho,
    subSegmento: fallback.subSegmento ?? null,
  };
}
