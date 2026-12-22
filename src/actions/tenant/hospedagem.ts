"use server";

import { atualizarStatusAgendamento } from "@/actions/tenant/agenda";
import { requireTenantUserAction } from "@/lib/auth-guards";
import { criarEstadia, isTipoEstadia, remarcarEstadia, TIPOS_ESTADIA } from "@/lib/hospedagem";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { revalidatePath } from "next/cache";
import { z } from "zod";

type Resultado = { success: boolean; message: string };

async function unidadeAtual(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { unidadeId } = await resolveQueryScope(account.id);
  if (!unidadeId) return null;
  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId: account.id },
    select: { id: true, accountId: true },
  });
  return unidade;
}

function revalidar(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/hospedagem"));
  revalidatePath(getTenantAppPath(tenantSlug, "/painel"));
}

const reservaSchema = z.object({
  servicoId: z.string().min(1, "Escolha hospedagem ou creche."),
  clienteId: z.string().min(1, "Escolha o tutor."),
  petIds: z.array(z.string().min(1)).min(1, "Escolha pelo menos um pet."),
  checkinKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de entrada inválida."),
  checkinHora: z.string().optional(),
  checkoutKey: z.string().optional(),
  observacao: z.string().trim().max(300).optional(),
});

export async function criarReservaPainel(
  tenantSlug: string,
  entrada: unknown,
): Promise<Resultado & { total?: number }> {
  const parsed = reservaSchema.safeParse(entrada);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Confira os dados." };
  }
  const unidade = await unidadeAtual(tenantSlug);
  if (!unidade) return { success: false, message: "Unidade não encontrada." };
  const r = await criarEstadia({
    accountId: unidade.accountId,
    unidadeId: unidade.id,
    ...parsed.data,
    origem: "RECEPCAO",
  });
  if (!r.ok) return { success: false, message: r.error };
  revalidar(tenantSlug);
  return { success: true, message: "Reserva criada.", total: r.total };
}

async function reservaDaUnidade(tenantSlug: string, agendamentoId: string) {
  const unidade = await unidadeAtual(tenantSlug);
  if (!unidade) return null;
  return prisma.agendamento.findFirst({
    where: {
      id: agendamentoId,
      unidadeId: unidade.id,
      servico: { tipo: { in: TIPOS_ESTADIA } },
    },
    select: { id: true, status: true, checkoutEm: true, servico: { select: { tipo: true } } },
  });
}

/** Check-in = COMPARECEU: gera a receita e a comissão, como num atendimento. */
export async function fazerCheckin(
  tenantSlug: string,
  agendamentoId: string,
  formaPagamento?: string,
): Promise<Resultado> {
  const reserva = await reservaDaUnidade(tenantSlug, agendamentoId);
  if (!reserva) return { success: false, message: "Reserva não encontrada." };
  if (reserva.status === "CANCELADO") {
    return { success: false, message: "Reserva cancelada." };
  }
  const r = await atualizarStatusAgendamento(tenantSlug, agendamentoId, "COMPARECEU", {
    formaPagamento,
  });
  revalidar(tenantSlug);
  revalidatePath(getTenantAppPath(tenantSlug, "/atendimentos"));
  revalidatePath(getTenantAppPath(tenantSlug, "/agenda"));
  return r.success ? { success: true, message: "Check-in feito." } : r;
}

export async function fazerCheckout(tenantSlug: string, agendamentoId: string): Promise<Resultado> {
  const reserva = await reservaDaUnidade(tenantSlug, agendamentoId);
  if (!reserva) return { success: false, message: "Reserva não encontrada." };
  if (reserva.status !== "COMPARECEU") {
    return { success: false, message: "Faça o check-in antes do check-out." };
  }
  await prisma.agendamento.update({
    where: { id: agendamentoId },
    data: { checkoutEm: reserva.checkoutEm ?? new Date() },
  });
  revalidar(tenantSlug);
  return {
    success: true,
    message: isTipoEstadia(reserva.servico?.tipo) && reserva.servico?.tipo === "CRECHE"
      ? "Saída registrada."
      : "Check-out feito.",
  };
}

const remarcarSchema = z.object({
  agendamentoId: z.string().min(1),
  checkinKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de entrada inválida."),
  checkoutKey: z.string().optional(),
});

/** Trocar as datas da reserva (o "Remarcar" do hotel). */
export async function remarcarReserva(
  tenantSlug: string,
  entrada: unknown,
): Promise<Resultado & { total?: number }> {
  const parsed = remarcarSchema.safeParse(entrada);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Confira as datas." };
  }
  const unidade = await unidadeAtual(tenantSlug);
  if (!unidade) return { success: false, message: "Unidade não encontrada." };
  const r = await remarcarEstadia({ unidadeId: unidade.id, ...parsed.data });
  if (!r.ok) return { success: false, message: r.error };
  revalidar(tenantSlug);
  revalidatePath(getTenantAppPath(tenantSlug, "/agenda"));
  return { success: true, message: "Reserva remarcada.", total: r.total };
}

/** Cancelar libera a vaga de todos os dias da estadia. */
export async function cancelarReserva(tenantSlug: string, agendamentoId: string): Promise<Resultado> {
  const reserva = await reservaDaUnidade(tenantSlug, agendamentoId);
  if (!reserva) return { success: false, message: "Reserva não encontrada." };
  const r = await atualizarStatusAgendamento(tenantSlug, agendamentoId, "CANCELADO");
  revalidar(tenantSlug);
  return r.success ? { success: true, message: "Reserva cancelada. A vaga foi liberada." } : r;
}

const vagasSchema = z.object({
  vagasHospedagem: z.coerce.number().int().min(0, "Vagas não podem ser negativas.").max(500),
  vagasCreche: z.coerce.number().int().min(0, "Vagas não podem ser negativas.").max(500),
});

export async function salvarVagas(tenantSlug: string, entrada: unknown): Promise<Resultado> {
  const parsed = vagasSchema.safeParse(entrada);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Vagas inválidas." };
  }
  const unidade = await unidadeAtual(tenantSlug);
  if (!unidade) return { success: false, message: "Unidade não encontrada." };
  await prisma.unidade.update({ where: { id: unidade.id }, data: parsed.data });
  revalidar(tenantSlug);
  revalidatePath(getTenantAppPath(tenantSlug, "/configuracoes"));
  return { success: true, message: "Vagas salvas." };
}
