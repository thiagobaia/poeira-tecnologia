import "server-only";

import { prisma } from "@/lib/prisma";
import type { ScopeWhere } from "@/lib/unidade-scope";

/**
 * "Vieram uma vez e não voltaram": exatamente 1 comparecimento na história,
 * entre 90 e 30 dias atrás (quem veio há menos de 30 dias ainda não teve
 * tempo de voltar), e nenhum horário futuro marcado.
 *
 * Usado no Espelho do painel e na aba "Não voltaram" de /clientes — a mesma
 * regra nos dois lugares, pra o número do painel bater com a lista.
 */
export const NAO_VOLTARAM_JANELA_DIAS = 90;
export const NAO_VOLTARAM_CARENCIA_DIAS = 30;

function diasAtras(agora: Date, dias: number) {
  const d = new Date(agora);
  d.setDate(d.getDate() - dias);
  return d;
}

export async function idsClientesNaoVoltaram(
  scopeWhere: ScopeWhere,
  agora = new Date(),
): Promise<string[]> {
  const inicio = diasAtras(agora, NAO_VOLTARAM_JANELA_DIAS);
  const fim = diasAtras(agora, NAO_VOLTARAM_CARENCIA_DIAS);

  const [visitas, comHorarioFuturo] = await Promise.all([
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: { ...scopeWhere, status: "COMPARECEU" },
      _count: { id: true },
      _max: { dataHoraInicio: true },
    }),
    prisma.agendamento.findMany({
      where: {
        ...scopeWhere,
        dataHoraInicio: { gte: agora },
        status: { in: ["AGUARDANDO", "CONFIRMADO"] },
      },
      select: { clienteId: true },
      distinct: ["clienteId"],
    }),
  ]);

  const futuros = new Set(comHorarioFuturo.map((a) => a.clienteId));

  return visitas
    .filter((v) => {
      const ultima = v._max.dataHoraInicio;
      return (
        v._count.id === 1 &&
        ultima != null &&
        ultima >= inicio &&
        ultima < fim &&
        !futuros.has(v.clienteId)
      );
    })
    .map((v) => v.clienteId);
}
