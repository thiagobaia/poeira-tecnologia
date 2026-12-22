"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { timeStringToDate } from "@/lib/validations/profissional";
import { revalidatePath } from "next/cache";
import { z } from "zod";

type Resultado = { success: boolean; message: string };

async function contexto(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { unidadeId } = await resolveQueryScope(account.id);
  if (!unidadeId) return null;
  return { accountId: account.id, unidadeId };
}

function revalidar(tenantSlug: string) {
  for (const p of ["/painel", "/configuracoes", "/agenda", "/catalogo", "/profissionais"]) {
    revalidatePath(getTenantAppPath(tenantSlug, p));
  }
}

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const horarioSchema = z
  .object({
    dias: z.array(z.enum(["SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM"])).min(1, "Escolha pelo menos um dia."),
    inicio: hora,
    fim: hora,
  })
  .refine((d) => d.inicio < d.fim, { message: "O fim precisa ser depois do início." });

/** "Sim, é isso" (padrão do nicho) ou "Ajustar": grava o horário da semana. */
export async function salvarHorarioSimples(tenantSlug: string, entrada: unknown): Promise<Resultado> {
  const ctx = await contexto(tenantSlug);
  if (!ctx) return { success: false, message: "Unidade não encontrada." };
  const parsed = horarioSchema.safeParse(entrada);
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? "Confira o horário." };
  const { dias, inicio, fim } = parsed.data;
  await prisma.$transaction([
    prisma.horarioFuncionamento.deleteMany({ where: { unidadeId: ctx.unidadeId } }),
    prisma.horarioFuncionamento.createMany({
      data: dias.map((diaSemana) => ({
        accountId: ctx.accountId,
        unidadeId: ctx.unidadeId,
        diaSemana,
        horaInicio: timeStringToDate(inicio),
        horaFim: timeStringToDate(fim),
      })),
    }),
    prisma.unidade.update({ where: { id: ctx.unidadeId }, data: { horarioConfirmadoEm: new Date() } }),
  ]);
  revalidar(tenantSlug);
  return { success: true, message: "Horário salvo." };
}

const precosSchema = z.array(
  z.object({
    id: z.string().min(1),
    preco: z.coerce.number().min(0).max(100000),
    duracaoMinutos: z.coerce.number().int().min(5).max(600),
  }),
);

/** "Confirmar preços": serviço com preço passa a valer (ativo) no site e na agenda. */
export async function confirmarPrecos(tenantSlug: string, entrada: unknown): Promise<Resultado> {
  const ctx = await contexto(tenantSlug);
  if (!ctx) return { success: false, message: "Unidade não encontrada." };
  const parsed = precosSchema.safeParse(entrada);
  if (!parsed.success) return { success: false, message: "Confira preços e durações." };
  await prisma.$transaction([
    ...parsed.data.map((s) =>
      prisma.servico.updateMany({
        where: { id: s.id, unidadeId: ctx.unidadeId },
        data: { preco: s.preco, duracaoMinutos: s.duracaoMinutos, ...(s.preco > 0 ? { ativo: true } : {}) },
      }),
    ),
    prisma.unidade.update({ where: { id: ctx.unidadeId }, data: { precosConfirmadosEm: new Date() } }),
  ]);
  revalidar(tenantSlug);
  return { success: true, message: "Preços confirmados." };
}

const comissoesSchema = z.array(
  z.object({ id: z.string().min(1), percentual: z.coerce.number().min(0).max(100) }),
);

export async function salvarComissoes(tenantSlug: string, entrada: unknown): Promise<Resultado> {
  const ctx = await contexto(tenantSlug);
  if (!ctx) return { success: false, message: "Unidade não encontrada." };
  const parsed = comissoesSchema.safeParse(entrada);
  if (!parsed.success) return { success: false, message: "Comissão vai de 0% a 100%." };
  await prisma.$transaction(
    parsed.data.map((p) =>
      prisma.profissional.updateMany({
        where: { id: p.id, unidadeId: ctx.unidadeId },
        data: { percentualComissao: p.percentual },
      }),
    ),
  );
  revalidar(tenantSlug);
  return { success: true, message: "Comissões salvas." };
}

/** "Copiar link" conta como feito no checklist. */
export async function marcarLinkCompartilhado(tenantSlug: string): Promise<Resultado> {
  const ctx = await contexto(tenantSlug);
  if (!ctx) return { success: false, message: "Unidade não encontrada." };
  await prisma.unidade.updateMany({
    where: { id: ctx.unidadeId, linkCompartilhadoEm: null },
    data: { linkCompartilhadoEm: new Date() },
  });
  revalidar(tenantSlug);
  return { success: true, message: "Link copiado." };
}
