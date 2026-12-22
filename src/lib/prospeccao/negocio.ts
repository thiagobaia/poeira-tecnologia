import "server-only";

import type { Nicho, Prisma } from "@/generated/prisma/client";
import { digitosWhatsapp, linkWhatsappLead } from "@/lib/lead-contato";
import { prisma } from "@/lib/prisma";

type Cliente = Prisma.TransactionClient | typeof prisma;

export type DadosNegocio = {
  nome: string;
  /** Telefone em qualquer formato; vira só dígitos com DDD, sem o 55. */
  telefone?: string | null;
  cidade?: string | null;
  placeId?: string | null;
  nicho?: Nicho | null;
  /** De onde veio: previa, contato-frio, rastro… */
  origem: string;
};

/** Só dígitos com DDD, sem o 55; null quando não tem DDD + número. */
export function foneNegocio(valor?: string | null): string | null {
  const d = digitosWhatsapp(valor ?? "");
  return d.length >= 10 ? d : null;
}

/** WhatsApp do negócio: lead do formulário leva o texto pronto; o resto abre a conversa vazia. */
export function linkWhatsappNegocio(whatsapp: string | null, nome: string, origem: string): string | null {
  if (!whatsapp) return null;
  return origem.startsWith("landing-") ? linkWhatsappLead(whatsapp, nome) : `https://wa.me/55${whatsapp}`;
}

/**
 * Acha o negócio por placeId, telefone ou nome (nessa ordem) e completa o que
 * faltar; sem par, cria. Prévia, demo e conversa sempre apontam para ele.
 */
export async function acharOuCriarNegocio(dados: DadosNegocio, db: Cliente = prisma): Promise<string> {
  const nome = dados.nome.trim() || "Sem nome";
  const fone = foneNegocio(dados.telefone);
  const placeId = dados.placeId?.trim() || null;
  const cidade = dados.cidade?.trim() || null;

  const existente =
    (placeId && (await db.leadContato.findFirst({ where: { placeId }, orderBy: { criadoEm: "asc" } }))) ||
    (fone && (await db.leadContato.findFirst({ where: { whatsapp: fone }, orderBy: { criadoEm: "asc" } }))) ||
    (await db.leadContato.findFirst({
      where: { nomeNegocio: { equals: nome, mode: "insensitive" } },
      orderBy: { criadoEm: "asc" },
    }));

  if (existente) {
    const completar: Prisma.LeadContatoUpdateInput = {};
    if (!existente.placeId && placeId) completar.placeId = placeId;
    if (!existente.whatsapp && fone) completar.whatsapp = fone;
    if (!existente.cidade && cidade) completar.cidade = cidade;
    if (!existente.nicho && dados.nicho) completar.nicho = dados.nicho;
    if (Object.keys(completar).length) {
      await db.leadContato.update({ where: { id: existente.id }, data: completar });
    }
    return existente.id;
  }

  const novo = await db.leadContato.create({
    data: { nomeNegocio: nome, whatsapp: fone, cidade, placeId, nicho: dados.nicho ?? null, origem: dados.origem },
    select: { id: true },
  });
  return novo.id;
}
