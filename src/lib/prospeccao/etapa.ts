import "server-only";

import type { AgenteProspeccao, EtapaProspeccao, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ETAPAS, NOME_ETAPA, NOME_MOTIVO, type MotivoDescarte } from "@/lib/prospeccao/agentes";
import { registrarEvento, type Autor } from "@/lib/prospeccao/eventos";

type Cliente = Prisma.TransactionClient | typeof prisma;

const ordem = (e: EtapaProspeccao) => ETAPAS.findIndex((x) => x.id === e);

/** Quem responde por cada etapa quando o negócio é movido à mão. */
const AGENTE_DA_ETAPA: Record<EtapaProspeccao, AgenteProspeccao> = {
  ENCONTRADO: "RASTRO",
  PREVIA_PRONTA: "PREVIAS",
  CONTATADO: "CONVERSA",
  RESPONDEU: "CONVERSA",
  FECHADO: "CONVERSA",
  DESCARTADO: "CONVERSA",
};

async function aplicar(
  db: Cliente,
  leadId: string,
  de: EtapaProspeccao,
  para: EtapaProspeccao,
  agente: AgenteProspeccao | Autor,
  extra: Prisma.LeadContatoUpdateInput = {},
  motivo?: MotivoDescarte | null,
) {
  // Saiu do Descartado: o motivo não vale mais.
  const motivoDescarte = para === "DESCARTADO" ? (motivo ?? "outro") : null;
  await db.leadContato.update({ where: { id: leadId }, data: { etapa: para, etapaEm: new Date(), motivoDescarte, ...extra } });
  await registrarEvento(
    {
      leadId,
      agente,
      tipo: "ETAPA_MUDOU",
      texto: `${NOME_ETAPA[de]} → ${NOME_ETAPA[para]}${motivoDescarte ? ` (${NOME_MOTIVO[motivoDescarte]})` : ""}`,
    },
    db,
  );
}

/**
 * Avança sozinho com o que aconteceu (prévia, contato, resposta); nunca volta.
 * Descartado só sai sozinho quando o negócio responde.
 */
export async function avancarEtapa(
  leadId: string,
  para: EtapaProspeccao,
  agente: AgenteProspeccao | Autor,
  db: Cliente = prisma,
): Promise<boolean> {
  const lead = await db.leadContato.findUnique({ where: { id: leadId }, select: { etapa: true } });
  if (!lead) return false;
  const voltou = lead.etapa === "DESCARTADO" && para === "RESPONDEU";
  if (!voltou && (para === "DESCARTADO" || ordem(para) <= ordem(lead.etapa))) return false;
  await aplicar(db, leadId, lead.etapa, para, agente);
  return true;
}

/** Arrastar na Esteira: vai para qualquer etapa. Fechado guarda o valor; Contatado marca a data. */
export async function moverEtapa(
  leadId: string,
  para: EtapaProspeccao,
  valorFechado: number | null,
  db: Cliente = prisma,
  /** Quem moveu; sem ele, o agente que responde pela etapa. */
  autor?: Autor,
  /** Descartado: por que saiu da esteira. */
  motivo?: MotivoDescarte | null,
): Promise<boolean> {
  const lead = await db.leadContato.findUnique({ where: { id: leadId }, select: { etapa: true, contatadoEm: true } });
  if (!lead || (lead.etapa === para && para !== "DESCARTADO")) return false;
  const extra: Prisma.LeadContatoUpdateInput = {};
  if (para === "FECHADO") extra.valorFechado = valorFechado;
  if (para !== "DESCARTADO" && ordem(para) >= ordem("CONTATADO") && !lead.contatadoEm) extra.contatadoEm = new Date();
  await aplicar(db, leadId, lead.etapa, para, autor ?? AGENTE_DA_ETAPA[para], extra, motivo);
  return true;
}
