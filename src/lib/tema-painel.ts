import "server-only";

import { cache } from "react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Claro ou escuro do painel de afiliados: segue o tema do usuário (executivo vira escuro). */
export type TemaPainel = "claro" | "escuro";
export const temaPainel = cache(async (): Promise<TemaPainel> => {
  const session = await auth();
  if (!session?.user?.id) return "claro";
  const u = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { temaPanel: true, temaEscuro: true },
  });
  if (!u) return "claro";
  if (u.temaPanel === "escuro" || u.temaPanel === "executivo") return "escuro";
  if (u.temaPanel === "claro") return "claro";
  return u.temaEscuro ? "escuro" : "claro";
});
