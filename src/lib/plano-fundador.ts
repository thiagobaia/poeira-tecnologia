import { PlanType } from "@/generated/prisma/client";
import { obterLoteAtivo } from "@/lib/fundador-lotes";
import type { NichoValue } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";

/**
 * Plano Fundador: preço do lote pra sempre, limitado a `maxVagas` pagantes
 * por nicho em cada lote (ver fundador-lotes.ts).
 *
 * A trava é na ENTRADA (home e diagnóstico param de oferecer quando lota).
 * Quem já ganhou a oferta mantém o direito ao lote dela até
 * `fundadorExpiraEm`, mesmo se passar do limite — nunca bloqueamos pagamento.
 */

/** Carência depois do fim do trial pra ativar o Fundador. */
export const CARENCIA_FUNDADOR_MS = 24 * 60 * 60 * 1000;

/** Lote 1 (o Fundador original). Fallback de contas sem lote gravado. */
export async function obterPlanoFundador() {
  return prisma.plan.findFirst({
    where: { tipo: PlanType.FUNDADOR, ativo: true },
    orderBy: [{ lote: "asc" }, { createdAt: "asc" }],
  });
}

/** Lote em que a conta entrou (contas antigas, sem lote gravado: lote 1). */
export async function obterPlanoFundadorDaConta(conta: {
  fundadorPlanoId: string | null;
}) {
  if (conta.fundadorPlanoId) {
    const plano = await prisma.plan.findFirst({
      where: { id: conta.fundadorPlanoId, tipo: PlanType.FUNDADOR },
    });
    if (plano) return plano;
  }
  return obterPlanoFundador();
}

export type ResumoVagasFundador = {
  preco: number;
  total: number;
  preenchidas: number;
  restantes: number;
};

/** Total, preenchidas e restantes do lote ativo do nicho (quiz e admin). */
export async function resumoVagasFundador(
  nicho: NichoValue = "BARBEARIA",
): Promise<ResumoVagasFundador> {
  const lote = await obterLoteAtivo(nicho);
  if (!lote) return { preco: 0, total: 0, preenchidas: 0, restantes: 0 };
  return {
    preco: lote.preco,
    total: lote.vagasTotal,
    preenchidas: lote.vagasTotal - lote.vagasRestantes,
    restantes: lote.vagasRestantes,
  };
}

/** A conta ainda pode ativar o Fundador (oferta não usada e dentro do prazo). */
export function ofertaFundadorValida(
  conta: { elegivelFundador: boolean; fundadorExpiraEm: Date | null },
  agora: Date = new Date(),
): boolean {
  return (
    conta.elegivelFundador &&
    conta.fundadorExpiraEm != null &&
    conta.fundadorExpiraEm.getTime() > agora.getTime()
  );
}

export async function contaPodeAtivarFundador(accountId: string): Promise<boolean> {
  const conta = await prisma.account.findUnique({
    where: { id: accountId },
    select: { elegivelFundador: true, fundadorExpiraEm: true },
  });
  return conta ? ofertaFundadorValida(conta) : false;
}

/** Lote que a conta pode ativar agora (null = sem oferta válida). */
export async function planoFundadorAtivavel(accountId: string) {
  const conta = await prisma.account.findUnique({
    where: { id: accountId },
    select: { elegivelFundador: true, fundadorExpiraEm: true, fundadorPlanoId: true },
  });
  if (!conta || !ofertaFundadorValida(conta)) return null;
  return obterPlanoFundadorDaConta(conta);
}

/**
 * Plano que o checkout aceita: o da vitrine pública ou, pra conta com oferta
 * válida, o lote do Fundador dela (que é oculto).
 */
export async function buscarPlanoCheckout(planId: unknown, accountId: string) {
  if (typeof planId !== "string" || !planId) return null;
  const plano = await prisma.plan.findUnique({ where: { id: planId, ativo: true } });
  if (!plano) return null;
  if (!plano.oculto) return plano;
  if (plano.tipo === PlanType.FUNDADOR) {
    const lote = await planoFundadorAtivavel(accountId);
    if (lote?.id === plano.id) return plano;
  }
  return null;
}
