import { prisma } from "@/lib/prisma";
import { resolveQueryScope } from "@/lib/unidade-scope";

export async function resolvePetshopUnidade(accountId: string) {
  const { unidadeId } = await resolveQueryScope(accountId);
  if (!unidadeId) return null;

  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId },
    select: { id: true, nicho: true, accountId: true },
  });

  if (!unidade || unidade.nicho !== "PETSHOP") {
    return null;
  }

  return unidade;
}
