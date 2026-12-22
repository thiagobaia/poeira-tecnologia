import { prisma } from "@/lib/prisma";

export async function getComprasFerramentas(accountId: string) {
  const compras = await prisma.compraFerramenta.findMany({
    where: { accountId, status: "PAGO" },
    orderBy: { criadoEm: "desc" },
    include: {
      ferramenta: {
        include: {
          versoes: { orderBy: { criadoEm: "desc" } },
        },
      },
    },
  });

  return compras.map((compra) => {
    const versoes = compra.ferramenta.versoes;
    const atual = versoes[0] ?? null;
    const novaVersao = atual != null && atual.criadoEm.getTime() > compra.criadoEm.getTime();
    return { ...compra, versoes, atual, novaVersao };
  });
}
