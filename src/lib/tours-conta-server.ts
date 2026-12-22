import { prisma } from "@/lib/prisma";
import {
  chaveTourEfetiva,
  montarTourConta,
  type TourContaChave,
} from "@/lib/tours-conta";
import type { PainelTourPasso } from "@/lib/painel-tour";

/** Passos do tour se o usuário ainda não viu esse painel; senão `null`. */
export async function tourContaPendente(
  userId: string,
  chave: TourContaChave,
  opts: { ativo: boolean },
): Promise<{ chave: string; passos: PainelTourPasso[] } | null> {
  const efetiva = chaveTourEfetiva(chave, opts.ativo);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { toursVistos: true },
  });
  if (!user || user.toursVistos.includes(efetiva)) return null;
  return { chave: efetiva, passos: montarTourConta(chave, opts) };
}
