import { startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { prisma } from "@/lib/prisma";

export type ResultadoMesProfissional = { faturou: number; comissao: number };

/**
 * Faturou e comissão do mês por profissional. Fonte única para Equipe,
 * Comissões e a busca (Ctrl+K), pra os números nunca divergirem.
 */
export async function getResultadoMesProfissionais(
  accountId: string,
): Promise<Map<string, ResultadoMesProfissional>> {
  const inicioMes = startOfDayBR(`${toDateKeyBR(new Date()).slice(0, 7)}-01`);
  const [receitas, comissoes] = await Promise.all([
    prisma.movimentoFinanceiro.groupBy({
      by: ["profissionalId"],
      where: { accountId, tipo: "RECEITA", data: { gte: inicioMes }, profissionalId: { not: null } },
      _sum: { valor: true },
    }),
    prisma.movimentoFinanceiro.groupBy({
      by: ["profissionalId"],
      where: {
        accountId,
        tipo: "DESPESA",
        categoria: "Comissão",
        data: { gte: inicioMes },
        profissionalId: { not: null },
      },
      _sum: { valor: true },
    }),
  ]);
  const mapa = new Map<string, ResultadoMesProfissional>();
  for (const r of receitas) {
    if (!r.profissionalId) continue;
    mapa.set(r.profissionalId, { faturou: Number(r._sum.valor ?? 0), comissao: 0 });
  }
  for (const c of comissoes) {
    if (!c.profissionalId) continue;
    const atual = mapa.get(c.profissionalId) ?? { faturou: 0, comissao: 0 };
    atual.comissao = Number(c._sum.valor ?? 0);
    mapa.set(c.profissionalId, atual);
  }
  return mapa;
}
