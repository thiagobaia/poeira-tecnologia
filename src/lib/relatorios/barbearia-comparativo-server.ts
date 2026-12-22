import { prisma } from "@/lib/prisma";
import { buildClientesAnalise } from "@/lib/relatorios/barbearia-clientes-analise";
import type { MetricasComparativo } from "@/lib/relatorios/barbearia-comparativo-shared";
import { buildProdutosPlanosAnalise } from "@/lib/relatorios/barbearia-produtos-planos-analise";
import type { ScopeWhere } from "@/lib/unidade-scope";
import type { Prisma } from "@/generated/prisma/client";

export type { ComparativoTemporal, MetricasComparativo } from "@/lib/relatorios/barbearia-comparativo-shared";
export { buildComparativoTemporal } from "@/lib/relatorios/barbearia-comparativo-shared";

type FetchMetricasParams = {
  scopeWhere: ScopeWhere;
  legacyScopeWhere: Prisma.AgendamentoWhereInput;
  inicio: Date;
  fim: Date;
  profissionalId?: string | null;
};

/** Busca métricas do intervalo usando a mesma lógica das análises do relatório. */
export async function fetchMetricasComparativoPeriodo({
  scopeWhere,
  legacyScopeWhere,
  inicio,
  fim,
  profissionalId,
}: FetchMetricasParams): Promise<MetricasComparativo> {
  const whereAgendamento: Prisma.AgendamentoWhereInput = {
    ...legacyScopeWhere,
    dataHoraInicio: { gte: inicio, lte: fim },
    ...(profissionalId ? { profissionalId } : {}),
  };

  const whereFinanceiro = {
    ...scopeWhere,
    data: { gte: inicio, lte: fim },
    tipo: "RECEITA" as const,
    ...(profissionalId ? { agendamento: { profissionalId } } : {}),
  };

  const [agendamentos, movimentos, clientesAnalise, { produtosAnalise, planosAnalise }] =
    await Promise.all([
      prisma.agendamento.findMany({
        where: whereAgendamento,
        select: { status: true },
      }),
      prisma.movimentoFinanceiro.findMany({
        where: whereFinanceiro,
        select: { valor: true },
      }),
      buildClientesAnalise({
        scopeWhere: legacyScopeWhere,
        inicio,
        fim,
        profissionalId,
      }),
      buildProdutosPlanosAnalise({ scopeWhere, inicio, fim }),
    ]);

  const compareceu = agendamentos.filter((a) => a.status === "COMPARECEU").length;
  const receitaTotal = movimentos.reduce((sum, m) => sum + Number(m.valor), 0);

  return {
    receitaTotal,
    compareceu,
    clientesAtendidos: clientesAnalise.resumo.clientesAtendidosNoPeriodo,
    receitaComplementar:
      produtosAnalise.receitaProdutos + planosAnalise.receitaPlanos,
  };
}
