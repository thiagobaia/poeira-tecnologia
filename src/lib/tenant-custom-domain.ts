import { prisma } from "@/lib/prisma";
import {
  buildRootOrigin,
  getRootDomain,
  resolveTenantSlug,
} from "@/lib/tenant";

function hostInstitucional(hostname: string): boolean {
  const rootDomain = getRootDomain();

  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".localhost")
  ) {
    return true;
  }

  if (hostname === rootDomain || hostname === `www.${rootDomain}`) {
    return true;
  }

  return false;
}

export type CustomDomainResolution =
  | { kind: "not_found" }
  | {
      kind: "pending_unit";
      dominio: string;
      painelUrl: string;
    }
  | { kind: "resolved"; slug: string };

/**
 * Resolve domínio custom: sem vínculo → página intermediária;
 * com unidade → slug Poeira Tecnologia para rewrite do tenant.
 */
export async function resolveCustomDomain(
  host: string,
): Promise<CustomDomainResolution> {
  const hostname = host.split(":")[0].toLowerCase();

  if (!hostname || hostInstitucional(hostname)) {
    return { kind: "not_found" };
  }

  const dominioCustom = await prisma.dominioCustom.findFirst({
    where: {
      dominio: hostname,
      account: {
        excluida: false,
        desativada: false,
      },
    },
    include: {
      unidades: {
        include: {
          unidade: {
            include: { subdominio: { select: { slug: true } } },
          },
        },
      },
    },
  });

  if (!dominioCustom) {
    return { kind: "not_found" };
  }

  if (dominioCustom.unidades.length === 0) {
    // Domínio próprio gerencia-se no dashboard da conta (domínio raiz).
    const painelUrl = `${buildRootOrigin(host)}/dashboard?aba=dominio`;

    return {
      kind: "pending_unit",
      dominio: dominioCustom.dominio,
      painelUrl,
    };
  }

  const primeiraUnidade = dominioCustom.unidades[0];
  const slug = primeiraUnidade.unidade.subdominio?.slug;

  if (!slug) {
    console.error(
      `[proxy] DominioCustom ${dominioCustom.id} sem subdomínio na unidade ${primeiraUnidade.unidadeId}`,
    );
    return { kind: "not_found" };
  }

  return { kind: "resolved", slug };
}

/**
 * Resolve slug Poeira Tecnologia a partir de domínio custom com unidade vinculada.
 * Retorna null se o host não for um domínio próprio conectado/vinculado.
 */
export async function lookupTenantByCustomDomain(
  host: string,
): Promise<string | null> {
  const result = await resolveCustomDomain(host);
  return result.kind === "resolved" ? result.slug : null;
}

/** Slug do tenant no host atual: subdomínio Poeira Tecnologia ou domínio próprio. */
export async function resolveTenantSlugFromRequest(
  host: string | null,
  headers: Headers,
): Promise<string | null> {
  const fromHost = resolveTenantSlug(host, headers);
  if (fromHost) return fromHost;
  if (!host) return null;
  return lookupTenantByCustomDomain(host);
}
