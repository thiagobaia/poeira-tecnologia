import type { AssinaturaStatus, Prisma } from "@/generated/prisma/client";
import type { ScopeWhere } from "@/lib/unidade-scope";

type PlanoWithRelations = Prisma.PlanoGetPayload<{
  include: {
    servicos: { include: { servico: { select: { id: true; nome: true } } } };
    _count: { select: { assinaturas: true } };
  };
}>;

type AssinaturaWithRelations = Prisma.PlanoAssinaturaGetPayload<{
  include: {
    plano: {
      include: {
        servicos: { include: { servico: { select: { id: true; nome: true } } } };
      };
    };
    cliente: { select: { id: true; nome: true; telefone: true } };
  };
}>;

const MS_PER_DAY = 86_400_000;

export function serializePlano(plano: PlanoWithRelations, assinaturasAtivas: number) {
  const preco = Number(plano.preco);
  const receitaMensal =
    plano.duracaoDias >= 28 ? assinaturasAtivas * preco : 0;

  return {
    id: plano.id,
    nome: plano.nome,
    descricao: plano.descricao,
    preco,
    duracaoDias: plano.duracaoDias,
    limiteUsos: plano.limiteUsos,
    ativo: plano.ativo,
    servicos: plano.servicos.map((ps) => ({
      id: ps.servico.id,
      nome: ps.servico.nome,
    })),
    totalAssinantes: assinaturasAtivas,
    receitaMensal,
    criadoEm: plano.criadoEm.toISOString(),
    atualizadoEm: plano.atualizadoEm.toISOString(),
  };
}

export function calcDiasRestantes(fimEm: Date | null, now = new Date()): number | null {
  if (!fimEm) return null;
  return Math.ceil((fimEm.getTime() - now.getTime()) / MS_PER_DAY);
}

export function calcUsosRestantes(limiteUsos: number | null, usosConsumidos: number): number | null {
  if (limiteUsos == null) return null;
  return Math.max(0, limiteUsos - usosConsumidos);
}

export function calcPercentualUso(limiteUsos: number | null, usosConsumidos: number): number | null {
  if (limiteUsos == null || limiteUsos <= 0) return null;
  return Math.min(100, Math.round((usosConsumidos / limiteUsos) * 100));
}

export function serializeAssinatura(assinatura: AssinaturaWithRelations, now = new Date()) {
  const limiteUsos = assinatura.plano.limiteUsos;
  const usosConsumidos = assinatura.usosConsumidos;
  const diasRestantes = calcDiasRestantes(assinatura.fimEm, now);

  return {
    id: assinatura.id,
    status: assinatura.status,
    origem: assinatura.origem,
    inicioEm: assinatura.inicioEm?.toISOString() ?? null,
    fimEm: assinatura.fimEm?.toISOString() ?? null,
    usosConsumidos,
    usosRestantes: calcUsosRestantes(limiteUsos, usosConsumidos),
    diasRestantes,
    percentualUso: calcPercentualUso(limiteUsos, usosConsumidos),
    avisoLimiteEnviado: assinatura.avisoLimiteEnviado,
    observacao: assinatura.observacao,
    criadoEm: assinatura.criadoEm.toISOString(),
    cliente: {
      id: assinatura.cliente.id,
      nome: assinatura.cliente.nome,
      telefone: assinatura.cliente.telefone,
    },
    plano: {
      id: assinatura.plano.id,
      nome: assinatura.plano.nome,
      preco: Number(assinatura.plano.preco),
      duracaoDias: assinatura.plano.duracaoDias,
      limiteUsos: assinatura.plano.limiteUsos,
      servicos: assinatura.plano.servicos.map((ps) => ({
        id: ps.servico.id,
        nome: ps.servico.nome,
      })),
    },
  };
}

export async function expirarAssinaturasVencidas(
  tx: Prisma.TransactionClient,
  scopeWhere: ScopeWhere,
  ids?: string[],
) {
  const now = new Date();
  await tx.planoAssinatura.updateMany({
    where: {
      ...scopeWhere,
      status: "ATIVA",
      fimEm: { lt: now },
      ...(ids?.length ? { id: { in: ids } } : {}),
    },
    data: { status: "VENCIDA" },
  });
}

export function statusAssinaturaLabel(status: AssinaturaStatus): string {
  const labels: Record<AssinaturaStatus, string> = {
    ATIVA: "Ativa",
    VENCIDA: "Vencida",
    CANCELADA: "Cancelada",
    PENDENTE: "Pendente",
  };
  return labels[status];
}
