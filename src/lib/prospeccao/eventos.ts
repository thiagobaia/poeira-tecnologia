import "server-only";

import type { AgenteProspeccao, Prisma, TipoEventoProspeccao } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { EventoTela } from "@/lib/prospeccao/agentes";

type Cliente = Prisma.TransactionClient | typeof prisma;

/** Quem fez: um agente da casa, ou o agente externo com o nome e a chave dele. */
export type Autor = { agente: AgenteProspeccao; agenteNome?: string | null; chaveAgenteId?: string | null };

export function autorDe(a: AgenteProspeccao | Autor): Autor {
  return typeof a === "string" ? { agente: a } : a;
}

/**
 * Chame dentro da transação, antes de gravar uma RESPOSTA_RECEBIDA. O `seq`
 * sai na hora do INSERT, mas a linha só aparece no COMMIT: sem a trava, duas
 * gravações simultâneas podem aparecer fora de ordem e o cursor de
 * /api/v1/conversas/novas pularia a que confirmou depois. A trava dura até o
 * fim da transação.
 */
export async function travarOrdemDasRecebidas(tx: Cliente): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(86001)`;
}

/** Toda ação da prospecção grava um evento no negócio. */
export async function registrarEvento(
  evento: { leadId: string; agente: AgenteProspeccao | Autor; tipo: TipoEventoProspeccao; texto: string },
  db: Cliente = prisma,
) {
  const autor = autorDe(evento.agente);
  return db.prospeccaoEvento.create({
    data: {
      leadId: evento.leadId,
      tipo: evento.tipo,
      texto: evento.texto.slice(0, 2000),
      agente: autor.agente,
      agenteNome: autor.agenteNome ?? null,
      chaveAgenteId: autor.chaveAgenteId ?? null,
    },
  });
}

export function eventoParaTela(e: {
  id: string;
  agente: AgenteProspeccao;
  tipo: TipoEventoProspeccao;
  texto: string;
  criadoEm: Date;
  porAgente: boolean;
  comIa: boolean;
  automatica: boolean;
  waId: string | null;
  agenteNome?: string | null;
}): EventoTela {
  return {
    id: e.id,
    agente: e.agente,
    tipo: e.tipo,
    texto: e.texto,
    criadoEm: e.criadoEm.toISOString(),
    porAgente: e.porAgente,
    comIa: e.comIa,
    automatica: e.automatica,
    viaWhatsapp: Boolean(e.waId),
    agenteNome: e.agenteNome ?? null,
  };
}

/** Histórico de um negócio, do mais antigo ao mais novo. */
export async function eventosDoNegocio(leadId: string, limite = 200): Promise<EventoTela[]> {
  const eventos = await prisma.prospeccaoEvento.findMany({
    where: { leadId },
    orderBy: { criadoEm: "desc" },
    take: limite,
  });
  return eventos.reverse().map(eventoParaTela);
}
