import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { ScopeWhere } from "@/lib/unidade-scope";

/**
 * Busca de cliente/tutor por telefone no site público: compara só os dígitos
 * dos dois lados, com ou sem o 55 e com ou sem o 9 extra do celular. A chave
 * é o DDD + os últimos 8 dígitos (o 9 extra fica entre os dois). O telefone
 * salvo no banco não muda.
 */

/** Só dígitos, sem o 55 do país quando ele vem na frente de um número com DDD. */
export function digitosTelefone(telefone: string): string {
  const d = telefone.replace(/\D/g, "");
  return d.length >= 12 && d.startsWith("55") ? d.slice(2) : d;
}

export function chaveTelefone(
  telefone: string,
): { ddd: string | null; final8: string } | null {
  const d = digitosTelefone(telefone);
  if (d.length < 8) return null;
  // 10 dígitos (fixo ou celular antigo) ou 11 (celular com o 9): tem DDD.
  const ddd = d.length === 10 || d.length === 11 ? d.slice(0, 2) : null;
  return { ddd, final8: d.slice(-8) };
}

/** Ids dos clientes do escopo com o mesmo telefone. */
export async function idsClientesPorTelefone(
  scope: ScopeWhere,
  telefone: string,
): Promise<string[]> {
  const chave = chaveTelefone(telefone);
  if (!chave) return [];
  const filtroEscopo =
    "unidadeId" in scope
      ? Prisma.sql`"unidadeId" = ${scope.unidadeId}`
      : Prisma.sql`"accountId" = ${scope.accountId}`;
  // Mesma normalização do lado do banco: só dígitos e sem o 55 na frente.
  const limpo = Prisma.sql`regexp_replace("telefone", '[^0-9]', '', 'g')`;
  const semPais = Prisma.sql`(CASE WHEN length(${limpo}) >= 12 AND left(${limpo}, 2) = '55' THEN substr(${limpo}, 3) ELSE ${limpo} END)`;
  const filtroDdd = chave.ddd
    ? Prisma.sql`AND (length(${semPais}) NOT IN (10, 11) OR left(${semPais}, 2) = ${chave.ddd})`
    : Prisma.empty;
  const linhas = await prisma.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "clientes"
    WHERE ${filtroEscopo}
      AND right(${semPais}, 8) = ${chave.final8}
      ${filtroDdd}
    LIMIT 20
  `;
  return linhas.map((l) => l.id);
}
