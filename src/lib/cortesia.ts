/**
 * Helpers puros de cortesia de mensalidade (sem Prisma / MP).
 */

export function adicionarMeses(base: Date, meses: number): Date {
  const d = new Date(base.getTime());
  d.setMonth(d.getMonth() + meses);
  return d;
}

export function cortesiaAindaVigente(
  cortesiaAte: Date | null | undefined,
  agora: Date = new Date(),
): boolean {
  if (!cortesiaAte) return false;
  return cortesiaAte.getTime() > agora.getTime();
}

/**
 * Webhook/MP não pode puxar a próxima cobrança para antes do fim da cortesia.
 */
export function respeitarCortesiaAte<
  T extends { proximaCobranca?: Date; renovaEm?: Date },
>(cortesiaAte: Date | null | undefined, proposta: T): T {
  if (!cortesiaAindaVigente(cortesiaAte)) return proposta;
  const piso = cortesiaAte as Date;
  const out = { ...proposta };
  if (out.proximaCobranca && out.proximaCobranca < piso) {
    out.proximaCobranca = piso;
  }
  if (out.renovaEm && out.renovaEm < piso) {
    out.renovaEm = piso;
  }
  return out;
}

export function calcularProximaCobrancaCortesia(
  atual: Date | null,
  meses: number,
  agora: Date = new Date(),
): Date {
  const base = atual && atual.getTime() > agora.getTime() ? atual : agora;
  return adicionarMeses(base, meses);
}
