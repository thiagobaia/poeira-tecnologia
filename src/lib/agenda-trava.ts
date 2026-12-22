import type { Prisma } from "@/generated/prisma/client";

/**
 * Uma gravação por vez na mesma agenda (profissional, ou unidade no hotel e na
 * creche). Quem chega junto espera a outra terminar e confere o horário de novo:
 * sem isto, dois clientes que confirmam ao mesmo tempo ficam com a mesma vaga.
 * A trava some sozinha no fim da transação.
 */
export async function travarAgenda(tx: Prisma.TransactionClient, dono: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`agenda:${dono}`}, 0))`;
}

/** Sai da transação desfazendo tudo, com a frase que a pessoa vai ler. */
export class HorarioOcupadoError extends Error {}
