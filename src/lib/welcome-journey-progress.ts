import type { WelcomeJourneyProgress } from "@/lib/welcome-journey-config";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";

export async function getWelcomeJourneyProgress(
  accountId: string,
): Promise<WelcomeJourneyProgress> {
  const { scopeId, scopeType } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [servicoCount, clienteCount, avaliacaoCount, agendamentoCount] =
    await Promise.all([
      prisma.servico.count({ where: scopeWhere }),
      prisma.cliente.count({ where: scopeWhere }),
      prisma.avaliacao.count({ where: scopeWhere }),
      prisma.agendamento.count({ where: scopeWhere }),
    ]);

  return {
    servicoCount,
    clienteCount,
    avaliacaoCount,
    agendamentoCount,
  };
}
