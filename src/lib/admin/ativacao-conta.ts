import { estadoContaCanonico } from "@/lib/estado-conta-canonico";
import { prisma } from "@/lib/prisma";

import { ETAPAS_ATIVACAO, type EtapaAtivacao } from "@/lib/admin/ativacao-etapas";

export {
  ETAPAS_ATIVACAO,
  ETAPA_ATIVACAO_LABEL,
  type EtapaAtivacao,
} from "@/lib/admin/ativacao-etapas";

export type AtivacaoConta = {
  servicosComPreco: number;
  profissionais: number;
  horariosConfigurados: boolean;
  agendamentos: number;
  onboardingConcluido: boolean;
  ultimoAcessoEm: Date | null;
  etapa: EtapaAtivacao;
};

/**
 * Etapa = a primeira ainda não cumprida, em ordem. "cadastrou" só fica de pé
 * enquanto a conta não passou do guia inicial nem configurou nada; com tudo
 * cumprido, a etapa é "pagou".
 */
function calcularEtapa(a: Omit<AtivacaoConta, "etapa">, pagou: boolean): EtapaAtivacao {
  const cumpridas: Record<EtapaAtivacao, boolean> = {
    cadastrou:
      a.onboardingConcluido ||
      a.servicosComPreco > 0 ||
      a.profissionais > 0 ||
      a.horariosConfigurados,
    servicos: a.servicosComPreco > 0,
    profissionais: a.profissionais > 0,
    horarios: a.horariosConfigurados,
    primeiro_agendamento: a.agendamentos > 0,
    pagou,
  };
  return ETAPAS_ATIVACAO.find((e) => !cumpridas[e]) ?? "pagou";
}

/** Ativação de várias contas com um número fixo de queries (sem N+1). */
export async function obterAtivacaoEmLote(
  accountIds: string[],
): Promise<Map<string, AtivacaoConta>> {
  const resultado = new Map<string, AtivacaoConta>();
  if (accountIds.length === 0) return resultado;
  const ids = { in: accountIds };

  const [contas, servicos, profissionais, horarios, agendamentos, acessos, principais, subs] =
    await Promise.all([
      prisma.account.findMany({
        where: { id: ids },
        select: { id: true, status: true, trialExpiraEm: true },
      }),
      prisma.servico.groupBy({
        by: ["accountId"],
        where: { accountId: ids, ativo: true, preco: { gt: 0 } },
        _count: { _all: true },
      }),
      prisma.profissional.groupBy({
        by: ["accountId"],
        where: { accountId: ids, ativo: true },
        _count: { _all: true },
      }),
      prisma.horarioFuncionamento.groupBy({
        by: ["accountId"],
        where: { accountId: ids, unidade: { principal: true } },
        _count: { _all: true },
      }),
      prisma.agendamento.groupBy({
        by: ["accountId"],
        where: { accountId: ids },
        _count: { _all: true },
      }),
      prisma.user.groupBy({
        by: ["accountId"],
        where: { accountId: ids },
        _max: { ultimoAcessoEm: true },
      }),
      prisma.unidade.findMany({
        where: { accountId: ids, principal: true },
        select: { accountId: true, tourPainelVistoEm: true },
      }),
      prisma.subscription.findMany({
        where: { accountId: ids },
        include: { plan: true },
        orderBy: { criadaEm: "desc" },
      }),
    ]);

  const contar = (rows: { accountId: string | null; _count: { _all: number } }[]) =>
    new Map(rows.map((r) => [r.accountId, r._count._all]));
  const servicosPor = contar(servicos);
  const profissionaisPor = contar(profissionais);
  const horariosPor = contar(horarios);
  const agendamentosPor = contar(agendamentos);
  const acessoPor = new Map(acessos.map((r) => [r.accountId, r._max.ultimoAcessoEm]));
  const onboardingPor = new Set(
    principais.filter((u) => u.tourPainelVistoEm).map((u) => u.accountId),
  );
  const subsPor = new Map<string, typeof subs>();
  for (const s of subs) {
    const lista = subsPor.get(s.accountId) ?? [];
    lista.push(s);
    subsPor.set(s.accountId, lista);
  }

  for (const conta of contas) {
    const base = {
      servicosComPreco: servicosPor.get(conta.id) ?? 0,
      profissionais: profissionaisPor.get(conta.id) ?? 0,
      horariosConfigurados: (horariosPor.get(conta.id) ?? 0) > 0,
      agendamentos: agendamentosPor.get(conta.id) ?? 0,
      onboardingConcluido: onboardingPor.has(conta.id),
      ultimoAcessoEm: acessoPor.get(conta.id) ?? null,
    };
    const pagou =
      estadoContaCanonico(
        { status: conta.status, trialExpiraEm: conta.trialExpiraEm },
        subsPor.get(conta.id) ?? [],
      ).estado === "ATIVO";
    resultado.set(conta.id, { ...base, etapa: calcularEtapa(base, pagou) });
  }

  return resultado;
}

export async function obterAtivacao(accountId: string): Promise<AtivacaoConta | null> {
  const lote = await obterAtivacaoEmLote([accountId]);
  return lote.get(accountId) ?? null;
}
