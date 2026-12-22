import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import type { RelatoriosWelcomeProgress } from "@/lib/relatorios-welcome-config";

export async function getRelatoriosWelcomeProgress(
  accountId: string,
): Promise<RelatoriosWelcomeProgress> {
  const { scopeId, scopeType } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const legacyScopeWhere = buildScopeWhereWithLegacy(
    accountId,
    scopeId,
    scopeType,
  );

  const [
    servicoCount,
    profissionalCount,
    clienteCount,
    agendamentoCount,
    atendimentoCount,
  ] = await Promise.all([
    prisma.servico.count({ where: scopeWhere }),
    prisma.profissional.count({ where: scopeWhere }),
    prisma.cliente.count({ where: legacyScopeWhere }),
    prisma.agendamento.count({ where: legacyScopeWhere }),
    prisma.agendamento.count({
      where: { ...legacyScopeWhere, status: "COMPARECEU" },
    }),
  ]);

  return {
    servicoCount,
    profissionalCount,
    clienteCount,
    agendamentoCount,
    atendimentoCount,
  };
}
