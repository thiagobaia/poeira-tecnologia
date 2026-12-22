"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import type { AgendaCalendarioConfig } from "@/lib/agenda-calendario";
import { getHorarioConfig } from "@/lib/horario-config";
import { isNichoPetshop } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";
import { getTenantSiteConfig } from "@/lib/tenant-site-config";
import { resolverPetParaAgendamento } from "@/lib/petshop-agendamento";
import { resolverPessoaGlobal } from "@/lib/resolver-pessoa-global";
import { buildScopeWhere, getUnidadeIdForCreate, resolveQueryScope } from "@/lib/unidade-scope";
import { z } from "zod";
import type { WhatsAppTemplatesConfig } from "@/lib/whatsapp-templates";
import type { DiaSemana } from "@/generated/prisma/client";

export type GavetaProfissional = { value: string; label: string; diasTrabalho: string[] };
export type GavetaServico = { id: string; nome: string; duracaoMinutos: number; preco: string };
export type GavetaServicoEstadia = {
  id: string;
  nome: string;
  tipo: "HOSPEDAGEM" | "CRECHE";
  preco: number;
};

export type GavetaDados = {
  profissionais: GavetaProfissional[];
  servicos: GavetaServico[];
  servicosEstadia: GavetaServicoEstadia[];
  calendarioConfig: AgendaCalendarioConfig;
  duracaoMaximaMinutos: number;
  isPetshop: boolean;
  nicho: string | null;
  subSegmento: string | null;
  whatsappTemplates: WhatsAppTemplatesConfig;
};

const tutorRapidoSchema = z.object({
  nome: z.string().trim().min(2, "Nome precisa ter pelo menos 2 letras."),
  telefone: z.string().trim().min(8, "Telefone inválido."),
  pet: z
    .object({
      nome: z.string().trim().min(2, "Nome do pet precisa ter pelo menos 2 letras."),
      raca: z.string().trim().min(2, "Informe a raça do pet."),
      porte: z.string().trim().min(1, "Escolha o porte do pet."),
    })
    .optional(),
});

/**
 * "+ Novo: <nome>" da gaveta quando o fluxo precisa do cliente já salvo
 * (reserva do hotel): cria o cliente/tutor e, no pet shop, o pet junto.
 */
export async function criarClienteRapido(
  tenantSlug: string,
  entrada: unknown,
): Promise<{ success: boolean; message: string; clienteId?: string; petId?: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = tutorRapidoSchema.safeParse(entrada);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Confira os dados." };
  }
  const data = parsed.data;
  const unidadeId = await getUnidadeIdForCreate(account.id);
  const pessoaGlobalId = await resolverPessoaGlobal(null, data.telefone);
  const cliente = await prisma.cliente.create({
    data: {
      accountId: account.id,
      unidadeId,
      nome: data.nome,
      telefone: data.telefone,
      pessoaGlobalId,
      criadoPor: "RECEPCAO",
    },
  });
  let petId: string | undefined;
  if (data.pet) {
    const r = await resolverPetParaAgendamento(prisma, {
      isPetshop: true,
      clienteId: cliente.id,
      unidadeId,
      petNovo: data.pet,
    });
    if (r.error) return { success: false, message: r.error, clienteId: cliente.id };
    petId = r.petId ?? undefined;
  }
  return { success: true, message: "Cadastro criado.", clienteId: cliente.id, petId };
}

/**
 * Tudo que a gaveta de agendamento precisa pra abrir em qualquer tela
 * (Dashboard, Agenda, ficha do cliente, passeios, hospedagem) sem cada uma
 * carregar profissionais e serviços por conta própria.
 */
export async function carregarGaveta(tenantSlug: string): Promise<GavetaDados> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [profissionais, servicos, servicosEstadia, horarios, horarioConfig, siteConfig, unidade] =
    await Promise.all([
      prisma.profissional.findMany({
        where: { ...scopeWhere, ativo: true },
        include: { horariosTrabalho: { select: { diaSemana: true } } },
        orderBy: { nome: "asc" },
      }),
      prisma.servico.findMany({
        where: { ...scopeWhere, ativo: true, tipo: "PADRAO" },
        orderBy: { nome: "asc" },
        select: { id: true, nome: true, duracaoMinutos: true, preco: true },
      }),
      prisma.servico.findMany({
        where: { ...scopeWhere, ativo: true, tipo: { in: ["HOSPEDAGEM", "CRECHE"] } },
        orderBy: { tipo: "asc" },
        select: { id: true, nome: true, tipo: true, preco: true },
      }),
      prisma.horarioFuncionamento.findMany({ where: scopeWhere, select: { diaSemana: true } }),
      getHorarioConfig(account.id),
      getTenantSiteConfig(account.id),
      unidadeId
        ? prisma.unidade.findFirst({
            where: { id: unidadeId, accountId: account.id },
            select: { nicho: true, subSegmento: true },
          })
        : Promise.resolve(null),
    ]);

  const diasAbertos = [...new Set(horarios.map((h) => h.diaSemana))] as DiaSemana[];
  const nicho = unidade?.nicho ?? account.nicho ?? null;

  return {
    profissionais: profissionais.map((p) => ({
      value: p.id,
      label: p.nome,
      diasTrabalho: p.segueHorarioUnidade
        ? diasAbertos
        : p.horariosTrabalho.map((h) => h.diaSemana),
    })),
    servicos: servicos.map((s) => ({
      id: s.id,
      nome: s.nome,
      duracaoMinutos: s.duracaoMinutos,
      preco: s.preco.toString(),
    })),
    servicosEstadia: servicosEstadia.map((s) => ({
      id: s.id,
      nome: s.nome,
      tipo: s.tipo as "HOSPEDAGEM" | "CRECHE",
      preco: Number(s.preco),
    })),
    calendarioConfig: { diasAbertos, limiteMaximoDias: horarioConfig.limiteMaximoDias },
    duracaoMaximaMinutos: horarioConfig.duracaoMaximaMinutos,
    isPetshop: isNichoPetshop(nicho),
    nicho,
    subSegmento: unidade?.subSegmento ?? null,
    whatsappTemplates: {
      confirmar: siteConfig.whatsappConfirmarTemplate,
      cancelar: siteConfig.whatsappCancelarTemplate,
      remarcar: siteConfig.whatsappRemarcarTemplate,
    },
  };
}
