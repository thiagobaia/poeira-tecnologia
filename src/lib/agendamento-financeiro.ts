import type { Prisma } from "@/generated/prisma/client";

/** Receita de serviço só existe depois do atendimento finalizado (COMPARECEU). */
export function statusAgendamentoGeraReceita(status: string): boolean {
  return status === "COMPARECEU";
}

export async function estornarMovimentosFinanceirosDoAgendamento(
  tx: Prisma.TransactionClient,
  params: { accountId: string; agendamentoId: string },
) {
  await tx.movimentoFinanceiro.deleteMany({
    where: {
      accountId: params.accountId,
      agendamentoId: params.agendamentoId,
      origem: "AGENDAMENTO",
    },
  });
}
