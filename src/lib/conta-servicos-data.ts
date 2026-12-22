import { prisma } from "@/lib/prisma";

export async function getContratosServico(accountId: string) {
  return prisma.contratoServico.findMany({
    where: { accountId },
    orderBy: { criadoEm: "desc" },
    include: { servico: { select: { nome: true } } },
  });
}
