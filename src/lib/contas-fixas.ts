import "server-only";

import { endOfMonth, partesBR, startOfMonth } from "@/lib/financeiro-periodo";
import { contasFixasSugeridas } from "@/lib/padroes-nicho";
import { prisma } from "@/lib/prisma";

/**
 * Contas fixas do mês: cadastradas uma vez, voltam todo mês (ContaRecorrente
 * gera a despesa do mês sem duplicar). A conta variável (água, luz) só vira
 * despesa quando o dono diz o valor do mês, no vencimento.
 */

export type ContaFixaLinha = {
  id: string | null;
  nome: string;
  valor: number | null;
  categoria: string;
  dia: number;
  variavel: boolean;
  /** Sugestão do nicho ainda não cadastrada. */
  sugerida: boolean;
};

const chave = (nome: string) => nome.trim().toLowerCase();

export async function getContasFixas(unidadeId: string): Promise<ContaFixaLinha[]> {
  const [unidade, contas] = await Promise.all([
    prisma.unidade.findUniqueOrThrow({ where: { id: unidadeId }, select: { nicho: true, subSegmento: true } }),
    prisma.contaRecorrente.findMany({
      where: { unidadeId, ativo: true },
      orderBy: [{ diaVencimento: "asc" }, { nome: "asc" }],
    }),
  ]);
  const existentes = new Set(contas.map((c) => chave(c.nome)));
  return [
    ...contas.map((c) => ({
      id: c.id,
      nome: c.nome,
      valor: Number(c.valor),
      categoria: c.categoria,
      dia: c.diaVencimento,
      variavel: c.valorVariavel,
      sugerida: false,
    })),
    ...contasFixasSugeridas(unidade.nicho, unidade.subSegmento)
      .filter((s) => !existentes.has(chave(s.nome)))
      .map((s) => ({ id: null, nome: s.nome, valor: null, categoria: s.categoria, dia: s.dia, variavel: s.variavel, sugerida: true })),
  ];
}

export async function totalContasFixas(unidadeId: string): Promise<{ quantidade: number; total: number }> {
  const r = await prisma.contaRecorrente.aggregate({
    where: { unidadeId, ativo: true },
    _count: { id: true },
    _sum: { valor: true },
  });
  return { quantidade: r._count.id, total: Number(r._sum.valor ?? 0) };
}

export type ContaVariavelPendente = {
  id: string;
  nome: string;
  dia: number;
  /** Valor do mês passado (ou o padrão cadastrado). */
  ultimoValor: number;
  venceHoje: boolean;
};

/** Contas variáveis que já venceram este mês e ainda não têm o valor do mês. */
export async function contasVariaveisPendentes(unidadeId: string, agora = new Date()): Promise<ContaVariavelPendente[]> {
  const { ano, mes, dia: hoje } = partesBR(agora);
  const contas = await prisma.contaRecorrente.findMany({
    where: { unidadeId, ativo: true, valorVariavel: true, diaVencimento: { lte: hoje } },
    include: {
      movimentos: {
        where: { tipo: "DESPESA" },
        orderBy: { data: "desc" },
        take: 1,
        select: { valor: true, data: true },
      },
    },
    orderBy: { diaVencimento: "asc" },
  });
  const inicio = startOfMonth(ano, mes);
  const fim = endOfMonth(ano, mes);
  return contas
    .filter((c) => {
      const ultimo = c.movimentos[0];
      return !ultimo || ultimo.data < inicio || ultimo.data > fim;
    })
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      dia: c.diaVencimento,
      ultimoValor: Number(c.movimentos[0]?.valor ?? c.valor),
      venceHoje: c.diaVencimento === hoje,
    }));
}
