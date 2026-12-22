"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { gerarChave, invalidarCacheChave } from "@/lib/api-agentes/chaves";
import { ESCOPOS_AGENTE } from "@/lib/api-agentes/escopos";
import { ESCOPOS_PADRAO_DO_PERFIL, PERFIS_AGENTE } from "@/lib/api-agentes/perfis";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";

type Resultado = { success: boolean; message: string };

const escoposSchema = z.array(z.enum(ESCOPOS_AGENTE)).min(1, "Escolha pelo menos um escopo.").max(ESCOPOS_AGENTE.length);
const idSchema = z.string().trim().min(1).max(64);

const novaSchema = z.object({
  nome: z.string().trim().min(2, "Dê um nome ao agente (ex.: Grok).").max(40, "Nome com até 40 letras."),
  escopos: escoposSchema.optional(),
  perfil: z.enum(PERFIS_AGENTE).default("VENDAS"),
});

function revalidar() {
  revalidatePath("/admin/configuracoes");
}

/** Cria a chave. Ela volta só aqui: no banco fica o hash. */
export async function criarChaveAgenteAction(entrada: unknown): Promise<Resultado & { chave?: string }> {
  const session = await requireSuperAdminAction();
  const parsed = novaSchema.safeParse(entrada);
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? "Confira os campos." };
  const { chave, prefixo, hash } = gerarChave();
  await prisma.chaveAgente.create({
    data: {
      nome: parsed.data.nome,
      escopos: [...new Set(parsed.data.escopos ?? ESCOPOS_PADRAO_DO_PERFIL[parsed.data.perfil])],
      escopo: parsed.data.perfil,
      prefixo,
      hash,
      criadoPorId: session.user?.id ?? null,
    },
  });
  revalidar();
  return { success: true, message: "Chave criada. Copie agora: ela não aparece de novo.", chave };
}

export async function salvarEscoposChaveAction(id: unknown, escopos: unknown): Promise<Resultado> {
  await requireSuperAdminAction();
  const chaveId = idSchema.safeParse(id);
  const lista = escoposSchema.safeParse(escopos);
  if (!chaveId.success) return { success: false, message: "Chave inválida." };
  if (!lista.success) return { success: false, message: lista.error.issues[0]?.message ?? "Escopos inválidos." };
  const r = await prisma.chaveAgente.updateMany({
    where: { id: chaveId.data, ativo: true },
    data: { escopos: [...new Set(lista.data)] },
  });
  if (!r.count) return { success: false, message: "Chave não encontrada ou desativada." };
  invalidarCacheChave({ id: chaveId.data });
  revalidar();
  return { success: true, message: "Escopos salvos." };
}

/** Troca o papel (VENDAS, CONTEUDO, BUFFER_WORKER, GERAL). Vale na hora. */
export async function salvarPerfilChaveAction(id: unknown, perfil: unknown): Promise<Resultado> {
  await requireSuperAdminAction();
  const chaveId = idSchema.safeParse(id);
  const p = z.enum(PERFIS_AGENTE).safeParse(perfil);
  if (!chaveId.success || !p.success) return { success: false, message: "Papel inválido." };
  const r = await prisma.chaveAgente.updateMany({ where: { id: chaveId.data, ativo: true }, data: { escopo: p.data } });
  if (!r.count) return { success: false, message: "Chave não encontrada ou desativada." };
  invalidarCacheChave({ id: chaveId.data });
  revalidar();
  return { success: true, message: "Papel salvo." };
}

/** Desativa de vez: a chave para de funcionar na hora. */
export async function desativarChaveAgenteAction(id: unknown): Promise<Resultado> {
  await requireSuperAdminAction();
  const chaveId = idSchema.safeParse(id);
  if (!chaveId.success) return { success: false, message: "Chave inválida." };
  const r = await prisma.chaveAgente.updateMany({
    where: { id: chaveId.data, ativo: true },
    data: { ativo: false, desativadoEm: new Date() },
  });
  if (!r.count) return { success: false, message: "Chave não encontrada ou já desativada." };
  invalidarCacheChave({ id: chaveId.data });
  revalidar();
  return { success: true, message: "Chave desativada." };
}
