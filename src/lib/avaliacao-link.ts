/**
 * Link de avaliação do atendimento: `/avaliar/<agendamento>-<assinatura>`.
 * A assinatura impede alguém de avaliar um atendimento que não é dele trocando
 * o código do endereço. Cada atendimento aceita uma avaliação.
 */
import "server-only";

import crypto from "crypto";

import { prisma } from "@/lib/prisma";
import { buildTenantOrigin } from "@/lib/tenant";

function assinar(id: string) {
  const segredo = process.env.AUTH_SECRET;
  if (!segredo) throw new Error("AUTH_SECRET ausente.");
  return crypto.createHmac("sha256", segredo).update(`avaliacao:${id}`).digest("hex").slice(0, 24);
}

export function lerCodigoAvaliacao(codigo: string): string | null {
  const m = /^([a-z0-9]{10,40})-([a-f0-9]{24})$/.exec(codigo);
  if (!m) return null;
  return crypto.timingSafeEqual(Buffer.from(assinar(m[1])), Buffer.from(m[2])) ? m[1] : null;
}

export async function linkAvaliacao(unidadeId: string, agendamentoId: string): Promise<string | null> {
  const u = await prisma.unidade.findUnique({ where: { id: unidadeId }, select: { subdominio: { select: { slug: true } } } });
  if (!u?.subdominio) return null;
  return `${buildTenantOrigin(u.subdominio.slug, process.env.NEXT_PUBLIC_APP_URL ?? null)}/avaliar/${agendamentoId}-${assinar(agendamentoId)}`;
}
