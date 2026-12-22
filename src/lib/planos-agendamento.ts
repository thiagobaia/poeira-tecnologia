import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export type PlanoCoberturaResult = {
  cobertoPlano: boolean;
  assinaturaId?: string;
};

export async function processarUsoPlanoNoAgendamento(
  tx: Prisma.TransactionClient,
  params: {
    accountId: string;
    agendamentoId: string;
    clienteId: string;
    servicoId: string;
  },
): Promise<PlanoCoberturaResult> {
  const { accountId, agendamentoId, clienteId, servicoId } = params;
  const now = new Date();

  const usoExistente = await tx.planoUso.findFirst({
    where: { agendamentoId },
  });
  if (usoExistente) {
    return { cobertoPlano: true, assinaturaId: usoExistente.assinaturaId };
  }

  const assinatura = await tx.planoAssinatura.findFirst({
    where: {
      accountId,
      clienteId,
      status: "ATIVA",
      OR: [{ fimEm: null }, { fimEm: { gte: now } }],
    },
    include: {
      plano: {
        include: {
          servicos: { where: { servicoId } },
        },
      },
    },
    orderBy: { fimEm: "desc" },
  });

  if (!assinatura || assinatura.plano.servicos.length === 0) {
    return { cobertoPlano: false };
  }

  const limiteUsos = assinatura.plano.limiteUsos;
  if (limiteUsos != null && assinatura.usosConsumidos >= limiteUsos) {
    return { cobertoPlano: false };
  }

  const novosUsos = assinatura.usosConsumidos + 1;
  const atingiuLimite = limiteUsos != null && novosUsos >= limiteUsos;

  await tx.planoUso.create({
    data: {
      assinaturaId: assinatura.id,
      agendamentoId,
      servicoId,
    },
  });

  await tx.planoAssinatura.update({
    where: { id: assinatura.id },
    data: {
      usosConsumidos: novosUsos,
      ...(atingiuLimite && !assinatura.avisoLimiteEnviado
        ? { avisoLimiteEnviado: true }
        : {}),
    },
  });

  return { cobertoPlano: true, assinaturaId: assinatura.id };
}
