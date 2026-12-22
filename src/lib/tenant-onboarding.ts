import { prisma } from "@/lib/prisma";

export type TenantOnboardingStatus = {
  totalProfissionais: number;
  totalServicos: number;
  horarioConfigurado: boolean;
  needsOnboarding: boolean;
  profissionalConcluido: boolean;
  servicoConcluido: boolean;
  horarioConcluido: boolean;
};

export async function getTenantOnboardingStatus(
  accountId: string,
): Promise<TenantOnboardingStatus> {
  const [totalProfissionais, totalServicos, horariosFuncionamento] =
    await Promise.all([
      prisma.profissional.count({ where: { accountId } }),
      // Serviço padrão nasce sem preço: só conta o que já tem preço.
      prisma.servico.count({ where: { accountId, preco: { gt: 0 } } }),
      prisma.horarioFuncionamento.count({ where: { accountId } }),
    ]);

  const profissionalConcluido = totalProfissionais >= 1;
  const servicoConcluido = totalServicos >= 1;
  const horarioConcluido = horariosFuncionamento >= 1;
  const needsOnboarding = !(profissionalConcluido && servicoConcluido);

  return {
    totalProfissionais,
    totalServicos,
    horarioConfigurado: horarioConcluido,
    needsOnboarding,
    profissionalConcluido,
    servicoConcluido,
    horarioConcluido,
  };
}
