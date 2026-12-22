import type { AssinaturaOrigem, Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient;

function observacaoPlano(
  origem: AssinaturaOrigem,
  assinaturaId: string,
  renovacao = false,
): string {
  const texto = renovacao
    ? "Renovação"
    : origem === "APP"
      ? "Solicitado pelo app"
      : "Vinculado manualmente";
  return `${texto}|assinatura:${assinaturaId}`;
}

export async function criarMovimentoFinanceiroPlano(
  tx: Tx,
  params: {
    accountId: string;
    unidadeId: string | null;
    assinaturaId: string;
    planoNome: string;
    clienteNome: string;
    valor: number | { toString(): string };
    origem: AssinaturaOrigem;
    renovacao?: boolean;
    verificarDuplicata?: boolean;
    formaPagamento?: string | null;
  },
) {
  const {
    accountId,
    unidadeId,
    assinaturaId,
    planoNome,
    clienteNome,
    valor,
    origem,
    renovacao = false,
    verificarDuplicata = false,
    formaPagamento = null,
  } = params;

  if (verificarDuplicata) {
    const existente = await tx.movimentoFinanceiro.findFirst({
      where: {
        accountId,
        origem: "PLANO",
        tipo: "RECEITA",
        observacao: { contains: `assinatura:${assinaturaId}` },
      },
    });
    if (existente) return;
  }

  await tx.movimentoFinanceiro.create({
    data: {
      accountId,
      unidadeId,
      tipo: "RECEITA",
      origem: "PLANO",
      tipoReceita: "PLANO",
      profissionalId: null,
      descricao: `Plano — ${planoNome} — ${clienteNome}`,
      valor: Number(valor),
      data: new Date(),
      categoria: "Plano",
      formaPagamento,
      observacao: observacaoPlano(origem, assinaturaId, renovacao),
    },
  });
}
