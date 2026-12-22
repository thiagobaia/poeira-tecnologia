"use server";

import { auth } from "@/lib/auth";
import {
  listarNotificacoesProfissional,
  marcarNotificacoesLidas,
} from "@/lib/notificacoes-profissional";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function marcarNotificacoesLidasAction() {
  const session = await auth();
  if (!session?.user?.id) return { success: false };

  const profissional = await prisma.profissionalPlataforma.findFirst({
    where: { userId: session.user.id, ativo: true },
    select: { id: true },
  });
  if (!profissional) return { success: false };

  await marcarNotificacoesLidas(profissional.id);
  revalidatePath("/comercial", "layout");
  return { success: true };
}

export async function carregarNotificacoesStaffAction() {
  const session = await auth();
  if (!session?.user?.id) return [];

  const profissional = await prisma.profissionalPlataforma.findFirst({
    where: { userId: session.user.id, ativo: true },
    select: { id: true },
  });
  if (!profissional) return [];

  return listarNotificacoesProfissional(profissional.id, 15);
}
