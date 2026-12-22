import { prisma } from "@/lib/prisma";

export type ContaNavFlags = {
  temNicho: boolean;
  temFerramentas: boolean;
  temContratos: boolean;
};

export async function getContaNavFlags(accountId: string): Promise<ContaNavFlags> {
  const [ferramentas, contratos, account] = await Promise.all([
    prisma.compraFerramenta.count({
      where: { accountId, status: "PAGO" },
    }),
    prisma.contratoServico.count({ where: { accountId } }),
    prisma.account.findUnique({
      where: { id: accountId },
      select: {
        accountType: true,
        ferramentasPainelOculto: true,
        servicosPainelOculto: true,
      },
    }),
  ]);

  return {
    temNicho: account?.accountType !== "CLIENTE",
    temFerramentas: ferramentas > 0 && !account?.ferramentasPainelOculto,
    temContratos: contratos > 0 && !account?.servicosPainelOculto,
  };
}
