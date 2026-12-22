"use server";

import { revalidateTenantPublicPaths } from "@/lib/revalidate-unidade";
import { prisma } from "@/lib/prisma";
import { atendimentoDoCodigo } from "./atendimento";

export async function avaliar(tenant: string, codigo: string, nota: number, comentario: string): Promise<{ ok: boolean; erro?: string }> {
  if (typeof tenant !== "string" || typeof codigo !== "string" || typeof comentario !== "string") return { ok: false, erro: "Dados inválidos." };
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) return { ok: false, erro: "Escolha de 1 a 5 estrelas." };
  const a = await atendimentoDoCodigo(tenant, codigo);
  if (!a) return { ok: false, erro: "Este link não vale mais." };
  if (a.jaAvaliou) return { ok: true };
  const texto = comentario.trim().slice(0, 600);
  // No site aparece "Marina S.", não o nome inteiro.
  const partes = a.cliente.nome.trim().split(/\s+/);
  const autorNome = partes.length > 1 ? `${partes[0]} ${partes.at(-1)![0]}.` : partes[0];
  try {
    await prisma.avaliacao.create({
      data: { accountId: a.accountId, unidadeId: a.unidadeId, clienteId: a.cliente.id, agendamentoId: a.id, autorNome, nota, comentario: texto, origem: "APP", visivel: true },
    });
  } catch (e) {
    // Dois toques no botão: a primeira já entrou.
    if ((e as { code?: string }).code === "P2002") return { ok: true };
    console.error("[avaliar]", e);
    return { ok: false, erro: "Não deu para enviar. Tente de novo." };
  }
  if (a.unidadeId) {
    const conversa = await prisma.conversaWa.findFirst({ where: { unidadeId: a.unidadeId, telefone: { endsWith: a.cliente.telefone.replace(/\D/g, "").slice(-8) } }, select: { id: true } });
    if (conversa) {
      await prisma.mensagemWa.create({ data: { conversaId: conversa.id, direcao: "NOTA", autor: "EQUIPE", autorNome: "Avaliação", texto: `Cliente deu nota ${nota} de 5${texto ? `: "${texto}"` : "."}` } });
    }
  }
  revalidateTenantPublicPaths(tenant);
  return { ok: true };
}
