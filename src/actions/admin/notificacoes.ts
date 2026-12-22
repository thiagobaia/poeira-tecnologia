"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

function escopoDoAdmin(adminId: string | undefined) {
  return { OR: [{ adminId: null }, ...(adminId ? [{ adminId }] : [])] };
}

export async function marcarNotificacaoAdminLida(id: string) {
  const session = await requireSuperAdminAction();
  await prisma.adminNotificacao.updateMany({
    where: { id, lida: false, ...escopoDoAdmin(session.user.id) },
    data: { lida: true },
  });
  return { success: true };
}

export async function marcarTodasNotificacoesAdminLidas() {
  const session = await requireSuperAdminAction();
  await prisma.adminNotificacao.updateMany({
    where: { lida: false, ...escopoDoAdmin(session.user.id) },
    data: { lida: true },
  });
  return { success: true };
}
