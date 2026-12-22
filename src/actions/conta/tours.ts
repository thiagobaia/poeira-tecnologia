"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isChaveTourValida } from "@/lib/tours-conta";

/** Concluiu ou pulou o passo a passo de um painel: não mostra mais. */
export async function marcarTourContaVisto(chave: string): Promise<void> {
  const session = await auth();
  if (!session?.user?.id || !isChaveTourValida(chave)) return;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { toursVistos: true },
  });
  if (!user || user.toursVistos.includes(chave)) return;

  await prisma.user.update({
    where: { id: session.user.id },
    data: { toursVistos: { push: chave } },
  });
}
