"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { revalidatePath } from "next/cache";
import { z } from "zod";

type Resultado = {
  success: boolean;
  message: string;
  fieldErrors?: Partial<Record<"nome" | "valorTotal", string>>;
};

const regraSchema = z.object({
  fonte: z.enum(["LUCRO", "PRODUTOS", "CLUBE", "SERVICO", "SEMANAL"]),
  tipo: z.enum(["PERCENTUAL", "FIXO"]),
  valor: z.number().positive().max(1_000_000),
  servicoId: z.string().nullable().optional(),
});

const metaSchema = z.object({
  nome: z.string().trim().min(2, "Diga pra que é a meta.").max(60, "Nome muito longo."),
  valorTotal: z
    .number({ error: "Coloque quanto custa." })
    .min(1, "Coloque quanto custa.")
    .max(10_000_000, "Valor muito alto."),
  tipo: z.enum(["CAIXINHA", "FATURAMENTO", "CLIENTES"]).default("CAIXINHA"),
  regras: z
    .array(regraSchema)
    .max(6)
    .default([])
    .refine((r) => r.every((x) => x.tipo !== "PERCENTUAL" || x.valor <= 100), "Percentual vai até 100%."),
  clientesTipo: z.enum(["NOVOS", "ASSINANTES"]).nullable().optional(),
  modelo: z.string().max(60).nullable().optional(),
});

type EntradaMeta = {
  nome: string;
  valorTotal: number;
  tipo?: "CAIXINHA" | "FATURAMENTO" | "CLIENTES";
  regras?: Array<{ fonte: string; tipo: string; valor: number; servicoId?: string | null }>;
  clientesTipo?: "NOVOS" | "ASSINANTES" | null;
  modelo?: string | null;
};

async function unidadeIdDo(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { unidadeId } = await resolveQueryScope(account.id);
  if (!unidadeId) return null;
  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId: account.id },
    select: { id: true },
  });
  return unidade?.id ?? null;
}

function revalidar(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/painel"));
  revalidatePath(getTenantAppPath(tenantSlug, "/metas"));
}

/** v1: uma meta ativa por vez. Meta já conquistada vai pro histórico sozinha. */
export async function criarMeta(
  tenantSlug: string,
  entrada: EntradaMeta,
): Promise<Resultado> {
  const parsed = metaSchema.safeParse(entrada);
  if (!parsed.success) {
    const e = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      message: "Confira os campos.",
      fieldErrors: { nome: e.nome?.[0], valorTotal: e.valorTotal?.[0] },
    };
  }
  const unidadeId = await unidadeIdDo(tenantSlug);
  if (!unidadeId) return { success: false, message: "Unidade não encontrada." };

  const ativa = await prisma.metaCaixinha.findFirst({
    where: { unidadeId, ativa: true },
    select: { id: true, conquistadaEm: true },
  });
  if (ativa && !ativa.conquistadaEm) {
    return {
      success: false,
      message: "Você já tem uma meta ativa. Conclua ou arquive antes de criar outra.",
    };
  }

  await prisma.$transaction([
    prisma.metaCaixinha.updateMany({
      where: { unidadeId, ativa: true },
      data: { ativa: false },
    }),
    prisma.metaCaixinha.create({
      data: {
        unidadeId,
        nome: parsed.data.nome,
        valorTotal: parsed.data.valorTotal,
        tipo: parsed.data.tipo,
        regras: parsed.data.tipo === "CAIXINHA" ? parsed.data.regras : [],
        clientesTipo: parsed.data.tipo === "CLIENTES" ? (parsed.data.clientesTipo ?? "NOVOS") : null,
        modelo: parsed.data.modelo ?? null,
      },
    }),
  ]);
  revalidar(tenantSlug);
  return { success: true, message: "Meta criada." };
}

/** Tira a meta ativa do topo e manda pro histórico (conquistada ou não). */
export async function arquivarMeta(
  tenantSlug: string,
  metaId: string,
): Promise<Resultado> {
  const unidadeId = await unidadeIdDo(tenantSlug);
  if (!unidadeId) return { success: false, message: "Unidade não encontrada." };
  const r = await prisma.metaCaixinha.updateMany({
    where: { id: metaId, unidadeId, ativa: true },
    data: { ativa: false, arquivadaEm: new Date() },
  });
  if (r.count === 0) return { success: false, message: "Meta não encontrada." };
  revalidar(tenantSlug);
  return { success: true, message: "Meta arquivada." };
}

/** Muda nome e valor da meta ativa. A barra recalcula no próximo carregamento. */
export async function editarMeta(
  tenantSlug: string,
  metaId: string,
  entrada: EntradaMeta,
): Promise<Resultado> {
  const parsed = metaSchema.safeParse(entrada);
  if (!parsed.success) {
    const e = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      message: "Confira os campos.",
      fieldErrors: { nome: e.nome?.[0], valorTotal: e.valorTotal?.[0] },
    };
  }
  const unidadeId = await unidadeIdDo(tenantSlug);
  if (!unidadeId) return { success: false, message: "Unidade não encontrada." };

  // Valor novo acima do acumulado desfaz o "batida"; abaixo, getMetaAtiva
  // marca de novo ao recalcular.
  const r = await prisma.metaCaixinha.updateMany({
    where: { id: metaId, unidadeId, ativa: true },
    data: {
      nome: parsed.data.nome,
      valorTotal: parsed.data.valorTotal,
      conquistadaEm: null,
      ...(entrada.tipo
        ? {
            tipo: parsed.data.tipo,
            regras: parsed.data.tipo === "CAIXINHA" ? parsed.data.regras : [],
            clientesTipo: parsed.data.tipo === "CLIENTES" ? (parsed.data.clientesTipo ?? "NOVOS") : null,
          }
        : {}),
    },
  });
  if (r.count === 0) return { success: false, message: "Meta não encontrada." };
  revalidar(tenantSlug);
  return { success: true, message: "Meta atualizada." };
}

/** Apaga a meta de vez (ativa, concluída ou arquivada). */
export async function excluirMeta(
  tenantSlug: string,
  metaId: string,
): Promise<Resultado> {
  const unidadeId = await unidadeIdDo(tenantSlug);
  if (!unidadeId) return { success: false, message: "Unidade não encontrada." };
  const r = await prisma.metaCaixinha.deleteMany({
    where: { id: metaId, unidadeId },
  });
  if (r.count === 0) return { success: false, message: "Meta não encontrada." };
  revalidar(tenantSlug);
  return { success: true, message: "Meta excluída." };
}

/**
 * Volta uma meta do histórico pra ativa, com progresso zerado (o acumulado
 * conta a partir de agora). Uma meta ativa por vez: a atual precisa estar
 * batida (vai pro histórico) ou ser arquivada antes.
 */
export async function reativarMeta(
  tenantSlug: string,
  metaId: string,
): Promise<Resultado> {
  const unidadeId = await unidadeIdDo(tenantSlug);
  if (!unidadeId) return { success: false, message: "Unidade não encontrada." };

  const ativa = await prisma.metaCaixinha.findFirst({
    where: { unidadeId, ativa: true },
    select: { id: true, conquistadaEm: true },
  });
  if (ativa && !ativa.conquistadaEm) {
    return {
      success: false,
      message: "Você já tem uma meta ativa. Arquive ela antes de reativar outra.",
    };
  }

  const alvo = await prisma.metaCaixinha.findFirst({
    where: { id: metaId, unidadeId, ativa: false },
    select: { id: true },
  });
  if (!alvo) return { success: false, message: "Meta não encontrada." };

  await prisma.$transaction([
    prisma.metaCaixinha.updateMany({
      where: { unidadeId, ativa: true },
      data: { ativa: false },
    }),
    prisma.metaCaixinha.update({
      where: { id: alvo.id },
      data: {
        ativa: true,
        conquistadaEm: null,
        arquivadaEm: null,
        criadaEm: new Date(),
      },
    }),
  ]);
  revalidar(tenantSlug);
  return { success: true, message: "Meta reativada. O progresso começa do zero." };
}

/**
 * "Separei": registra que o dono separou esse valor pra meta nesta semana.
 * O Poeira Tecnologia não guarda dinheiro — é só o registro do que ele separou.
 */
export async function registrarSeparacao(
  tenantSlug: string,
  metaId: string,
  valor: number,
): Promise<Resultado> {
  if (!Number.isFinite(valor) || valor <= 0 || valor > 1_000_000) {
    return { success: false, message: "Informe quanto você separou." };
  }
  const unidadeId = await unidadeIdDo(tenantSlug);
  if (!unidadeId) return { success: false, message: "Unidade não encontrada." };
  const meta = await prisma.metaCaixinha.findFirst({ where: { id: metaId, unidadeId, ativa: true }, select: { id: true } });
  if (!meta) return { success: false, message: "Meta não encontrada." };
  const hojeKey = toDateKeyBR(new Date());
  const d = new Date(`${hojeKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  await prisma.metaSeparacao.create({
    data: { metaId, valor, semanaInicio: startOfDayBR(d.toISOString().slice(0, 10)) },
  });
  revalidar(tenantSlug);
  return { success: true, message: "Anotado: separado pra meta." };
}

/** O aviso de 25/50/75/100% do Dashboard foi visto (não repete). */
export async function marcarMarcoVisto(tenantSlug: string, metaId: string, marco: number): Promise<Resultado> {
  const unidadeId = await unidadeIdDo(tenantSlug);
  if (!unidadeId) return { success: false, message: "Unidade não encontrada." };
  const meta = await prisma.metaCaixinha.findFirst({ where: { id: metaId, unidadeId }, select: { marcosAvisados: true } });
  if (!meta) return { success: false, message: "Meta não encontrada." };
  // Marco maior cobre os menores (quem pulou de 20% pra 60% vê um aviso só).
  const marcos = [...new Set([...meta.marcosAvisados, ...[25, 50, 75, 100].filter((m) => m <= marco)])];
  await prisma.metaCaixinha.update({ where: { id: metaId }, data: { marcosAvisados: marcos } });
  revalidar(tenantSlug);
  return { success: true, message: "" };
}
