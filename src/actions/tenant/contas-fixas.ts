"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { endOfMonth, partesBR, startOfMonth } from "@/lib/financeiro-periodo";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { diaVencimentoParaData } from "@/lib/validations/financeiro";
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
  for (const p of ["/painel", "/financeiro", "/configuracoes"]) {
    revalidatePath(getTenantAppPath(tenantSlug, p));
  }
}

const linhaSchema = z.object({
  id: z.string().nullable().optional(),
  nome: z.string().trim().min(2).max(80),
  valor: z.coerce.number().min(0).max(1_000_000),
  categoria: z.string().trim().min(1).max(60),
  dia: z.coerce.number().int().min(1).max(31),
  variavel: z.boolean(),
  remover: z.boolean().optional(),
});

/**
 * Salva a lista de contas fixas: sugestão com valor vira conta, conta
 * existente é atualizada, "remover" desativa (o histórico fica).
 */
export async function salvarContasFixas(tenantSlug: string, entrada: unknown): Promise<Resultado> {
  const ctx = await contexto(tenantSlug);
  if (!ctx) return { success: false, message: "Unidade não encontrada." };
  const parsed = z.array(linhaSchema).max(40).safeParse(entrada);
  if (!parsed.success) return { success: false, message: "Confira nomes, valores e dias." };
  let novas = 0;
  await prisma.$transaction(async (tx) => {
    for (const l of parsed.data) {
      if (l.id) {
        await tx.contaRecorrente.updateMany({
          where: { id: l.id, unidadeId: ctx.unidadeId },
          data: l.remover
            ? { ativo: false }
            : { nome: l.nome, valor: l.valor, categoria: l.categoria, diaVencimento: l.dia, valorVariavel: l.variavel },
        });
      } else if (!l.remover && l.valor > 0) {
        await tx.contaRecorrente.create({
          data: {
            accountId: ctx.accountId,
            unidadeId: ctx.unidadeId,
            nome: l.nome,
            valor: l.valor,
            categoria: l.categoria,
            diaVencimento: l.dia,
            valorVariavel: l.variavel,
            ativo: true,
          },
        });
        novas += 1;
      }
    }
  });
  revalidar(tenantSlug);
  return { success: true, message: novas > 0 ? `${novas} ${novas === 1 ? "conta cadastrada" : "contas cadastradas"}. Voltam todo mês.` : "Contas salvas." };
}

const valorSchema = z.object({
  contaId: z.string().min(1),
  valor: z.coerce.number().positive("Informe o valor da conta."),
});

/** "Conta de luz vence hoje — qual foi o valor?": lança a despesa do mês. */
export async function informarValorConta(tenantSlug: string, entrada: unknown): Promise<Resultado> {
  const ctx = await contexto(tenantSlug);
  if (!ctx) return { success: false, message: "Unidade não encontrada." };
  const parsed = valorSchema.safeParse(entrada);
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? "Confira o valor." };
  const conta = await prisma.contaRecorrente.findFirst({
    where: { id: parsed.data.contaId, unidadeId: ctx.unidadeId, ativo: true },
  });
  if (!conta) return { success: false, message: "Conta não encontrada." };
  const { ano, mes } = partesBR(new Date());
  await prisma.$transaction(async (tx) => {
    // Primeiro a conta: segura um segundo clique até este terminar.
    await tx.contaRecorrente.update({
      where: { id: conta.id },
      data: { valor: parsed.data.valor, ultimaGeracaoMes: mes, ultimaGeracaoAno: ano },
    });
    const existente = await tx.movimentoFinanceiro.findFirst({
      where: {
        recorrenteId: conta.id,
        tipo: "DESPESA",
        data: { gte: startOfMonth(ano, mes), lte: endOfMonth(ano, mes) },
      },
    });
    if (existente) {
      await tx.movimentoFinanceiro.update({ where: { id: existente.id }, data: { valor: parsed.data.valor } });
    } else {
      await tx.movimentoFinanceiro.create({
        data: {
          accountId: ctx.accountId,
          unidadeId: ctx.unidadeId,
          tipo: "DESPESA",
          origem: "MANUAL",
          descricao: conta.nome,
          valor: parsed.data.valor,
          data: diaVencimentoParaData(mes, ano, conta.diaVencimento),
          categoria: conta.categoria,
          recorrenteId: conta.id,
        },
      });
    }
  });
  revalidar(tenantSlug);
  return { success: true, message: `${conta.nome}: valor do mês lançado.` };
}

/** Lista pro editor: contas cadastradas + sugestões do nicho ainda não usadas. */
export async function carregarContasFixas(tenantSlug: string) {
  const ctx = await contexto(tenantSlug);
  if (!ctx) return [];
  const { getContasFixas } = await import("@/lib/contas-fixas");
  return getContasFixas(ctx.unidadeId);
}
