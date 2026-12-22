"use server";

import { linkPainelNoSubdominio } from "@/actions/auth/painel-handoff";
import { auth } from "@/lib/auth";
import { painelDaPessoa } from "@/lib/painel-da-pessoa";
import { getPostLoginPath } from "@/lib/post-login-path";
import { prisma } from "@/lib/prisma";

/**
 * Destino após login: staff/admin no lugar certo; dono de um negócio só vai
 * direto pro painel no subdomínio dele (mesmo sistema de quem entra por
 * {slug}.poeira.tech). Pode voltar URL absoluta — o cliente navega com
 * window.location nesse caso.
 */
export async function resolverDestinoPosLogin(): Promise<string> {
  const session = await auth();
  if (!session?.user) return "/login";

  if (
    session.user.role === "SUPER_ADMIN" ||
    session.user.role === "ATENDENTE"
  ) {
    return getPostLoginPath(session.user.role, session.user.cargo);
  }

  // Cada pessoa vê um painel só (negócio, afiliado ou Central).
  const painel = await painelDaPessoa({
    userId: session.user.id,
    accountId: session.user.accountId ?? null,
  });

  if (painel.principal === "negocio") {
    const accountId = session.user.accountId;
    const subdominios = accountId
      ? await prisma.subdominio.count({ where: { accountId } })
      : 0;
    if (subdominios === 1) {
      const link = await linkPainelNoSubdominio();
      if (link) return link;
    }
  }
  return painel.href;
}
