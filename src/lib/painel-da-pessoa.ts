import "server-only";

import { getContaNavFlags } from "@/lib/conta-nav-flags";
import { prisma } from "@/lib/prisma";

export type PainelPrincipal = "negocio" | "afiliados" | "inicio";

export type OutroPainel = { href: string; label: string };

export type PainelDaPessoa = {
  principal: PainelPrincipal;
  href: string;
  /** Segundo painel da pessoa (só negócio + afiliado) — link discreto no menu do perfil. */
  outro: OutroPainel | null;
};

const HREF: Record<PainelPrincipal, string> = {
  negocio: "/dashboard",
  afiliados: "/afiliados/painel",
  inicio: "/",
};

/**
 * Cada pessoa vê UM painel, decidido pelos dados dela:
 * - tem unidade/nicho → painel da unidade (/dashboard);
 * - tem cadastro de afiliado e não tem unidade → painel do afiliado;
 * - sem unidade e sem afiliado → página inicial.
 * Negócio + afiliado: abre o negócio e o afiliado vira link no menu do perfil.
 */
export async function painelDaPessoa(params: {
  userId: string;
  accountId: string | null | undefined;
}): Promise<PainelDaPessoa> {
  const { userId, accountId } = params;
  const [flags, afiliado] = await Promise.all([
    accountId ? getContaNavFlags(accountId) : null,
    prisma.afiliado.findFirst({ where: { userId }, select: { id: true } }),
  ]);

  const temNegocio = Boolean(accountId && flags?.temNicho);
  const principal: PainelPrincipal = temNegocio ? "negocio" : afiliado ? "afiliados" : "inicio";
  const outro: OutroPainel | null =
    temNegocio && afiliado ? { href: HREF.afiliados, label: "Painel de afiliado" } : null;

  return { principal, href: HREF[principal], outro };
}

/** Link "voltar para o negócio" no menu do afiliado que também tem unidade. */
export async function outroPainelDoAfiliado(params: {
  accountId: string | null | undefined;
}): Promise<OutroPainel | null> {
  if (!params.accountId) return null;
  const flags = await getContaNavFlags(params.accountId);
  return flags.temNicho ? { href: HREF.negocio, label: "Painel do negócio" } : null;
}
