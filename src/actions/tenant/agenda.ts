"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import {
  addMinutes,
  combineDateAndTimeBR,
  endOfDayBR,
  formatarDataCurta,
  formatarHora,
  startOfDayBR,
  toDateKey,
  toDateKeyBR,
} from "@/lib/agenda-date";
import {
  calcularHorariosDisponiveis,
  calcularTodosSlots,
  horariosEfetivosProfissional,
  getMonthRange,
  regrasTurno,
  validarHorarioDisponivel,
  type SlotAgendamento,
} from "@/lib/agenda-disponibilidade";
import { STATUS_ATIVOS_CALENDARIO } from "@/lib/agenda-status";
import {
  getDuracaoTotal,
  getNomeServicos,
  getServicosDoAgendamento,
} from "@/lib/agendamento-servicos";
import {
  buscarPlanoAtivoCliente,
  criarAgendamentoMultiServico,
  type PlanoCobriuResposta,
} from "@/lib/agendamento-criacao";
import { restaurarPacotesSessoesDoAgendamento } from "@/lib/pacotes-sessoes-server";
import {
  estornarMovimentosFinanceirosDoAgendamento,
  statusAgendamentoGeraReceita,
} from "@/lib/agendamento-financeiro";
import {
  PET_SELECT_RESUMO,
  mapPetResumo,
  registrarProximoRetornoPet,
  resolverPetParaAgendamento,
  unidadeAtualEhPetshop,
} from "@/lib/petshop-agendamento";
import { calcularComissaoCompareceu } from "@/lib/comissao-profissional";
import { getFeriadosNoMes } from "@/lib/feriados-br";
import { filtroHorariosDaUnidade, WHERE_FORA_DE_ESTADIA } from "@/lib/hospedagem";
import type { Prisma } from "@/generated/prisma/client";
import { HorarioOcupadoError, travarAgenda } from "@/lib/agenda-trava";
import { prisma } from "@/lib/prisma";
import { resolverPessoaGlobal } from "@/lib/resolver-pessoa-global";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  getUnidadeIdForCreate,
  resolveQueryScope,
  type ScopeWhere,
} from "@/lib/unidade-scope";
import { getHorarioConfig, toRegrasAgendamentoProfissional } from "@/lib/horario-config";
import { validarDataHoraAgendamento, validarRegrasFuncionamentoAgendamento } from "@/lib/agenda-validacao";
import { getTenantAppPath } from "@/lib/tenant-paths";
import {
  bloqueioRapidoSchema,
  criarAgendamentoSchema,
  parseBloqueioRapidoFormData,
  parseCriarAgendamentoFormData,
  parseRemarcarAgendamentoFormData,
  remarcarAgendamentoSchema,
} from "@/lib/validations/agendamento";
import {
  montarMensagemWhatsAppAgendamento,
  WHATSAPP_TEMPLATE_DEFAULTS,
  type WhatsAppAgendamentoDados,
  type WhatsAppTemplateTipo,
} from "@/lib/whatsapp-templates";
import type { StatusAgendamento } from "@/generated/prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export type AgendaWhatsAppContext = {
  tipo: WhatsAppTemplateTipo;
  dados: WhatsAppAgendamentoDados;
};

export type AgendaWhatsAppEnvio = {
  automatico: boolean;
  sucesso: boolean;
  sessaoPerdida?: boolean;
};

export type AgendaActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
  whatsapp?: AgendaWhatsAppContext;
  whatsappEnvio?: AgendaWhatsAppEnvio;
  planoCobriu?: PlanoCobriuResposta | null;
};

export type AtualizarStatusAgendamentoResult = {
  success: boolean;
  message: string;
  cobertoPlano?: boolean;
  whatsapp?: AgendaWhatsAppContext;
  whatsappEnvio?: AgendaWhatsAppEnvio;
};

/** Regras do profissional + turno do passeio em grupo (capacidade do serviço). */
function regrasAgendaUnidade(
  horarioConfig: Parameters<typeof toRegrasAgendamentoProfissional>[0],
  profissional: Parameters<typeof toRegrasAgendamentoProfissional>[1],
  servicos: Array<{ id: string; capacidadePorHorario: number }>,
) {
  return {
    ...toRegrasAgendamentoProfissional(horarioConfig, profissional),
    ...regrasTurno(servicos),
  };
}

function buildWhatsAppDadosAgendamento(
  cliente: { nome: string; telefone: string },
  servicoNome: string,
  dateKey: string,
  hora: string,
): WhatsAppAgendamentoDados {
  return {
    nome: cliente.nome,
    telefone: cliente.telefone,
    data: formatarDataCurta(dateKey),
    hora,
    servico: servicoNome,
  };
}

async function tentarEnviarWhatsAppAgendamento(
  unidadeId: string | null,
  tipo: WhatsAppTemplateTipo,
  dados: WhatsAppAgendamentoDados,
) {
  if (!unidadeId) {
    return {
      whatsapp: { tipo, dados } as AgendaWhatsAppContext,
      whatsappEnvio: {
        automatico: false,
        sucesso: false,
      } satisfies AgendaWhatsAppEnvio,
    };
  }

  const configRow = await prisma.tenantSiteConfig.findUnique({
    where: { unidadeId },
    select: {
      whatsappConfirmarTemplate: true,
      whatsappCancelarTemplate: true,
      whatsappRemarcarTemplate: true,
    },
  });

  const mensagem = montarMensagemWhatsAppAgendamento(
    tipo,
    {
      confirmar:
        configRow?.whatsappConfirmarTemplate ?? WHATSAPP_TEMPLATE_DEFAULTS.confirmar,
      cancelar:
        configRow?.whatsappCancelarTemplate ?? WHATSAPP_TEMPLATE_DEFAULTS.cancelar,
      remarcar:
        configRow?.whatsappRemarcarTemplate ?? WHATSAPP_TEMPLATE_DEFAULTS.remarcar,
    },
    dados,
  );

  try {
    console.log("[WhatsApp] Iniciando tentativa de envio...");
    const { enviarMensagemWhatsApp } = await import("@/lib/whatsapp-send");
    console.log("[WhatsApp] Telefone:", dados.telefone);
    const envio = await enviarMensagemWhatsApp(unidadeId, dados.telefone, mensagem);
    console.log("[WhatsApp] Resultado:", envio);

    return {
      whatsapp: envio.enviado ? undefined : ({ tipo, dados } as AgendaWhatsAppContext),
      whatsappEnvio: {
        automatico: envio.via !== "wa.me" || envio.sessaoPerdida === true,
        sucesso: envio.enviado,
        sessaoPerdida: envio.sessaoPerdida === true,
      } satisfies AgendaWhatsAppEnvio,
    };
  } catch (err) {
    console.error("[WhatsApp] Erro:", err);
    return {
      whatsapp: { tipo, dados } as AgendaWhatsAppContext,
      whatsappEnvio: {
        automatico: false,
        sucesso: false,
      } satisfies AgendaWhatsAppEnvio,
    };
  }
}

function revalidateAgenda(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/agenda"));
}

function revalidatePainel(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/painel"));
}

function revalidateFinanceiroFromAgenda(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/financeiro"));
}

function revalidateAtendimentosFromAgenda(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/atendimentos"));
}

async function loadDisponibilidadeContext(
  scopeWhere: ScopeWhere,
  profissionalId: string,
  dateKey: string,
  excludeAgendamentoId?: string,
  db: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const dayStart = startOfDayBR(dateKey);
  const dayEnd = endOfDayBR(dateKey);

  const profissional = await db.profissional.findFirst({
    where: { id: profissionalId, ...scopeWhere, ativo: true },
    include: { horariosTrabalho: true },
  });

  if (!profissional) {
    return null;
  }

  const [bloqueios, agendamentos, horariosFuncionamento] = await Promise.all([
    db.bloqueioAgenda.findMany({
      where: {
        profissionalId,
        dataInicio: { lte: dayEnd },
        dataFim: { gte: dayStart },
      },
    }),
    db.agendamento.findMany({
      where: {
        ...scopeWhere,
        profissionalId,
        dataHoraInicio: { lte: dayEnd },
        dataHoraFim: { gte: dayStart },
        // Hotel e creche não ocupam a grade de horários do profissional.
        AND: [WHERE_FORA_DE_ESTADIA],
      },
      select: {
        id: true,
        dataHoraInicio: true,
        dataHoraFim: true,
        status: true,
        servicoId: true,
      },
    }),
    db.horarioFuncionamento.findMany({
      where: scopeWhere,
    }),
  ]);

  return {
    profissional,
    bloqueios,
    agendamentos,
    horariosFuncionamento,
    excludeAgendamentoId,
  };
}

export async function iniciarAgenda(tenantSlug: string): Promise<AgendaActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { unidadeId } = await resolveQueryScope(account.id);
  const unidadeTargetId = unidadeId ?? (await getUnidadeIdForCreate(account.id));

  if (!unidadeTargetId) {
    return {
      success: false,
      message: "Não foi possível identificar a unidade ativa.",
    };
  }

  const scopeWhere = buildScopeWhere(unidadeTargetId, "unidade");

  const [totalProfissionais, totalServicos] = await Promise.all([
    prisma.profissional.count({ where: { ...scopeWhere, ativo: true } }),
    prisma.servico.count({ where: { ...scopeWhere, ativo: true } }),
  ]);

  if (totalProfissionais === 0 || totalServicos === 0) {
    return {
      success: false,
      message: "Cadastre ao menos um profissional e um serviço antes de iniciar.",
    };
  }

  await prisma.unidade.update({
    where: { id: unidadeTargetId, accountId: account.id },
    data: { agendaIniciada: true },
  });

  revalidateAgenda(tenantSlug);

  return {
    success: true,
    message: "Agenda iniciada com sucesso!",
  };
}

export async function buscarResumoMes(
  tenantSlug: string,
  year: number,
  month: number,
  profissionalId?: string,
) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const soHorarios = await filtroHorariosDaUnidade(unidadeId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const { inicio, fim } = getMonthRange(year, month);

  const profissionalFilter = profissionalId
    ? { profissionalId }
    : {};

  const [agendamentos, bloqueios] = await Promise.all([
    prisma.agendamento.findMany({
      where: {
        ...scopeWhere,
        ...soHorarios,
        tipoEntrada: "AGENDADO",
        status: { in: STATUS_ATIVOS_CALENDARIO },
        dataHoraInicio: { gte: inicio, lte: fim },
        ...profissionalFilter,
      },
      select: { dataHoraInicio: true },
    }),
    prisma.bloqueioAgenda.findMany({
      where: {
        dataInicio: { lte: fim },
        dataFim: { gte: inicio },
        ...(profissionalId
          ? { profissionalId }
          : { profissional: scopeWhere }),
      },
      select: { dataInicio: true, dataFim: true },
    }),
  ]);

  const counts = new Map<string, number>();
  for (const agendamento of agendamentos) {
    const key = toDateKeyBR(agendamento.dataHoraInicio);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const bloqueioDays = new Set<string>();
  for (const bloqueio of bloqueios) {
    let cursorKey = toDateKeyBR(bloqueio.dataInicio);
    const endKey = toDateKeyBR(bloqueio.dataFim);
    const monthPrefix = `${year}-${month.toString().padStart(2, "0")}`;

    while (cursorKey <= endKey) {
      if (cursorKey.startsWith(monthPrefix)) {
        bloqueioDays.add(cursorKey);
      }
      const [y, m, d] = cursorKey.split("-").map(Number);
      const next = new Date(y, m - 1, d + 1);
      cursorKey = toDateKey(next);
      if (cursorKey > endKey) break;
    }
  }

  const feriados = getFeriadosNoMes(year, month).map((feriado) => ({
    dateKey: feriado.dateKey,
    nome: feriado.nome,
  }));

  return {
    agendamentosPorDia: Object.fromEntries(counts),
    diasComBloqueio: Array.from(bloqueioDays),
    feriados,
  };
}

/** Horários marcados de um dia, ou de `dateKey` até `ateDateKey` (no máximo 7 dias). */
export async function buscarAgendamentosDia(
  tenantSlug: string,
  dateKey: string,
  profissionalId?: string,
  ateDateKey: string = dateKey,
) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const soHorarios = await filtroHorariosDaUnidade(unidadeId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const inicio = startOfDayBR(dateKey);
  const limite = new Date(inicio.getTime() + 7 * 86_400_000 - 1);
  const pedido = endOfDayBR(ateDateKey);
  const fim = pedido < limite ? pedido : limite;

  const agendamentos = await prisma.agendamento.findMany({
    where: {
      ...scopeWhere,
      ...soHorarios,
      tipoEntrada: "AGENDADO",
      dataHoraInicio: { gte: inicio, lte: fim },
      ...(profissionalId ? { profissionalId } : {}),
    },
    include: {
      cliente: true,
      profissional: true,
      servico: true,
      itens: { include: { servico: true } },
      pet: { select: PET_SELECT_RESUMO },
    },
    orderBy: { dataHoraInicio: "asc" },
  });

  return agendamentos.map((agendamento) => ({
    id: agendamento.id,
    dataHoraInicio: agendamento.dataHoraInicio.toISOString(),
    dateKey: toDateKeyBR(agendamento.dataHoraInicio),
    dataHoraFim: agendamento.dataHoraFim.toISOString(),
    horario: `${formatarHora(agendamento.dataHoraInicio)} – ${formatarHora(agendamento.dataHoraFim)}`,
    horaInicio: formatarHora(agendamento.dataHoraInicio),
    clienteNome: agendamento.cliente.nome,
    clienteTelefone: agendamento.cliente.telefone,
    servicoNome: getNomeServicos(agendamento),
    servicoDuracaoMinutos: getDuracaoTotal(agendamento),
    profissionalNome: agendamento.profissional.nome,
    profissionalId: agendamento.profissionalId,
    servicoId: agendamento.servicoId,
    servicoIds: getServicosDoAgendamento(agendamento).map((s) => s.id),
    servicosDetalhe: getServicosDoAgendamento(agendamento).map((s) => ({
      id: s.id,
      nome: s.nome,
      valor: s.valor,
      duracaoMinutos: s.duracaoMinutos,
      cobertoPlano: s.cobertoPlano,
    })),
    status: agendamento.status,
    precoCobrado: agendamento.precoCobrado.toString(),
    pet: mapPetResumo(agendamento.pet),
    capacidadeTurno:
      agendamento.itens.length <= 1 ? (agendamento.servico?.capacidadePorHorario ?? 1) : 1,
  }));
}

export async function buscarHorariosDisponiveis(
  tenantSlug: string,
  profissionalId: string,
  dateKey: string,
  servicoIds: string[],
  agendamentoId?: string,
) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const servicos = await prisma.servico.findMany({
    where: { id: { in: servicoIds }, ...scopeWhere, ativo: true },
  });

  if (servicos.length !== servicoIds.length) {
    return [];
  }

  const duracaoMinutos = servicos.reduce(
    (acc, s) => acc + s.duracaoMinutos,
    0,
  );

  const context = await loadDisponibilidadeContext(
    scopeWhere,
    profissionalId,
    dateKey,
    agendamentoId,
  );

  if (!context) {
    return [];
  }

  const horarioConfig = await getHorarioConfig(account.id);

  return calcularHorariosDisponiveis({
    dateKey,
    duracaoMinutos,
    horariosTrabalho: horariosEfetivosProfissional(
      context.profissional,
      context.horariosFuncionamento,
    ),
    horariosFuncionamento: context.horariosFuncionamento,
    bloqueios: context.bloqueios,
    agendamentos: context.agendamentos,
    excludeAgendamentoId: agendamentoId,
    regras: regrasAgendaUnidade(horarioConfig, context.profissional, servicos),
  });
}

export async function buscarSlotsAgendamento(
  tenantSlug: string,
  profissionalId: string,
  dateKey: string,
  servicoIds: string[],
  agendamentoId?: string,
): Promise<SlotAgendamento[]> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const servicos = await prisma.servico.findMany({
    where: { id: { in: servicoIds }, ...scopeWhere, ativo: true },
  });

  if (servicos.length !== servicoIds.length) {
    return [];
  }

  const duracaoMinutos = servicos.reduce(
    (acc, s) => acc + s.duracaoMinutos,
    0,
  );

  const context = await loadDisponibilidadeContext(
    scopeWhere,
    profissionalId,
    dateKey,
    agendamentoId,
  );

  if (!context) {
    return [];
  }

  const horarioConfig = await getHorarioConfig(account.id);

  return calcularTodosSlots({
    dateKey,
    duracaoMinutos,
    horariosTrabalho: horariosEfetivosProfissional(
      context.profissional,
      context.horariosFuncionamento,
    ),
    horariosFuncionamento: context.horariosFuncionamento,
    bloqueios: context.bloqueios,
    agendamentos: context.agendamentos,
    excludeAgendamentoId: agendamentoId,
    regras: regrasAgendaUnidade(horarioConfig, context.profissional, servicos),
  });
}

export async function buscarClientes(tenantSlug: string, query: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const termo = query.trim();

  if (termo.length < 2) {
    return [];
  }

  const clientes = await prisma.cliente.findMany({
    where: {
      ...scopeWhere,
      OR: [
        { nome: { contains: termo, mode: "insensitive" } },
        { telefone: { contains: termo } },
      ],
    },
    orderBy: { nome: "asc" },
    take: 10,
    select: { id: true, nome: true, telefone: true, endereco: true },
  });

  return clientes.map((cliente) => ({
    id: cliente.id,
    nome: cliente.nome,
    telefone: cliente.telefone,
    endereco: cliente.endereco,
  }));
}

export async function criarAgendamento(
  tenantSlug: string,
  _prevState: AgendaActionState,
  formData: FormData,
): Promise<AgendaActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = criarAgendamentoSchema.safeParse(
    parseCriarAgendamentoFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhere(scopeId, scopeType);
    const unidadeId = await getUnidadeIdForCreate(account.id);

    const servicos = await prisma.servico.findMany({
      where: { id: { in: data.servicoIds }, ...scopeWhere, ativo: true },
    });

    if (servicos.length !== data.servicoIds.length) {
      return { success: false, message: "Um ou mais serviços não foram encontrados." };
    }

    const duracaoTotal = servicos.reduce(
      (acc, s) => acc + s.duracaoMinutos,
      0,
    );

    const horarioConfig = await getHorarioConfig(account.id);

    if (
      horarioConfig.duracaoMaximaMinutos > 0 &&
      duracaoTotal > horarioConfig.duracaoMaximaMinutos
    ) {
      return {
        success: false,
        message: `A duração total (${duracaoTotal} min) excede o limite de ${horarioConfig.duracaoMaximaMinutos} min configurado.`,
      };
    }

    const profissionalResumo = await prisma.profissional.findFirst({
      where: { id: data.profissionalId, ...scopeWhere, ativo: true },
      select: {
        id: true,
        almocoAtivo: true,
        almocoInicio: true,
        almocoFim: true,
      },
    });

    if (!profissionalResumo) {
      return { success: false, message: "Profissional não encontrado." };
    }

    const horariosFuncionamento = await prisma.horarioFuncionamento.findMany({
      where: scopeWhere,
    });

    const validacaoRegras = validarRegrasFuncionamentoAgendamento({
      dateKey: data.dateKey,
      horaInicio: data.horaInicio,
      duracaoMinutos: duracaoTotal,
      horariosFuncionamento,
      horarioConfig,
      profissionalAlmoco: profissionalResumo,
      nicho: account.nicho,
    });

    if (!validacaoRegras.valido) {
      return { success: false, message: validacaoRegras.message };
    }

    const validacaoDataHora = validarDataHoraAgendamento(
      data.dateKey,
      data.horaInicio,
    );
    if (!validacaoDataHora.valido) {
      return { success: false, message: validacaoDataHora.message };
    }

    const context = await loadDisponibilidadeContext(
      scopeWhere,
      data.profissionalId,
      data.dateKey,
    );

    if (!context) {
      return { success: false, message: "Profissional não encontrado." };
    }

    const conferirHorario = (ctx: NonNullable<typeof context>) => validarHorarioDisponivel({
      dateKey: data.dateKey,
      horaInicio: data.horaInicio,
      duracaoMinutos: duracaoTotal,
      horariosTrabalho: horariosEfetivosProfissional(
        ctx.profissional,
        ctx.horariosFuncionamento,
      ),
      horariosFuncionamento: ctx.horariosFuncionamento,
      bloqueios: ctx.bloqueios,
      agendamentos: ctx.agendamentos,
      regras: regrasAgendaUnidade(horarioConfig, ctx.profissional, servicos),
      nicho: account.nicho,
    });
    const validacao = conferirHorario(context);

    if (!validacao.disponivel) {
      return {
        success: false,
        message: validacao.motivo ?? "Horário indisponível.",
      };
    }

    const dataHoraInicio = combineDateAndTimeBR(data.dateKey, data.horaInicio);
    const dataHoraFim = addMinutes(dataHoraInicio, duracaoTotal);

    let clienteId = data.clienteId;
    let clienteWhatsApp: { nome: string; telefone: string };
    let clienteNome: string;

    if (data.clienteModo === "novo") {
      const pessoaGlobalId = await resolverPessoaGlobal(null, data.clienteTelefone!);
      const cliente = await prisma.cliente.create({
        data: {
          accountId: account.id,
          unidadeId,
          nome: data.clienteNome!,
          telefone: data.clienteTelefone!,
          pessoaGlobalId,
          criadoPor: "RECEPCAO",
          endereco: data.enderecoBusca || null,
        },
      });
      clienteId = cliente.id;
      clienteNome = cliente.nome;
      clienteWhatsApp = { nome: cliente.nome, telefone: cliente.telefone };
    } else {
      const cliente = await prisma.cliente.findFirst({
        where: { id: clienteId, ...buildScopeWhereWithLegacy(account.id, scopeId, scopeType) },
      });

      if (!cliente) {
        return { success: false, message: "Cliente não encontrado." };
      }

      clienteNome = cliente.nome;
      clienteWhatsApp = { nome: cliente.nome, telefone: cliente.telefone };
    }

    const planoAtivo = await buscarPlanoAtivoCliente(account.id, clienteId!, scopeWhere);
    const isPetshop = await unidadeAtualEhPetshop(account.id, unidadeId);
    const petResult = await resolverPetParaAgendamento(prisma, {
      isPetshop,
      clienteId: clienteId!,
      unidadeId,
      petId: data.petId,
      petNovo: {
        nome: data.petNome,
        raca: data.petRaca,
        porte: data.petPorte,
      },
    });

    if (petResult.error) {
      return { success: false, message: petResult.error };
    }

    const { planoCobriu, pacoteCobriu } = await prisma.$transaction(async (tx) => {
      await travarAgenda(tx, data.profissionalId);
      const atual = await loadDisponibilidadeContext(scopeWhere, data.profissionalId, data.dateKey, undefined, tx);
      if (!atual || !conferirHorario(atual).disponivel) {
        throw new HorarioOcupadoError("Esse horário acabou de ser preenchido. Escolha outro.");
      }
      return criarAgendamentoMultiServico(tx, {
        accountId: account.id,
        unidadeId,
        clienteId: clienteId!,
        clienteNome,
        profissionalId: data.profissionalId,
        servicoIds: data.servicoIds,
        servicos,
        dataHoraInicio,
        dataHoraFim,
        status: "CONFIRMADO",
        origemCriacao: "RECEPCAO",
        tipoEntrada: "AGENDADO",
        plano: planoAtivo,
        petId: petResult.petId,
        usarPacote: data.usarPacoteSessoes === true,
        enderecoBusca: data.enderecoBusca || null,
        instrucoesEspeciais: data.instrucoesEspeciais || null,
      });
    });

    revalidateAgenda(tenantSlug);
    revalidateFinanceiroFromAgenda(tenantSlug);

    const whatsappDados = buildWhatsAppDadosAgendamento(
      clienteWhatsApp,
      getNomeServicos({ itens: servicos.map((s) => ({ servicoId: s.id, duracaoMinutos: s.duracaoMinutos, valor: Number(s.preco), cobertoPlano: false, servico: { nome: s.nome } })) }),
      data.dateKey,
      data.horaInicio,
    );
    const envio = await tentarEnviarWhatsAppAgendamento(
      unidadeId,
      "confirmar",
      whatsappDados,
    );

    let message = envio.whatsappEnvio.sucesso
      ? "Agendamento criado e cliente avisado no WhatsApp!"
      : "Agendamento criado com sucesso!";

    if (planoCobriu) {
      message = planoCobriu.valorCobrado > 0
        ? `${message} Plano "${planoCobriu.planoNome}" cobriu: ${planoCobriu.servicosCobertos.join(", ")}.`
        : `${message} Coberto integralmente pelo plano "${planoCobriu.planoNome}".`;
    }

    if (pacoteCobriu) {
      message = `${message} Pacote usado: ${pacoteCobriu.resumo}.`;
    }

    return {
      success: true,
      message,
      whatsapp: envio.whatsapp,
      whatsappEnvio: envio.whatsappEnvio,
      planoCobriu,
    };
  } catch (e) {
    return {
      success: false,
      message: e instanceof HorarioOcupadoError ? e.message : "Não foi possível criar o agendamento. Tente novamente.",
    };
  }
}

export async function remarcarAgendamento(
  tenantSlug: string,
  _prevState: AgendaActionState,
  formData: FormData,
): Promise<AgendaActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = remarcarAgendamentoSchema.safeParse(
    parseRemarcarAgendamentoFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { agendamentoId, dateKey, horaInicio } = parsed.data;

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhere(scopeId, scopeType);

    const agendamento = await prisma.agendamento.findFirst({
      where: { id: agendamentoId, ...scopeWhere },
      include: { servico: true, cliente: true, itens: { include: { servico: true } } },
    });

    if (!agendamento) {
      return { success: false, message: "Agendamento não encontrado." };
    }

    if (agendamento.status === "CANCELADO") {
      return { success: false, message: "Agendamento cancelado não pode ser remarcado." };
    }

    const horarioConfig = await getHorarioConfig(account.id);
    const horariosFuncionamento = await prisma.horarioFuncionamento.findMany({
      where: scopeWhere,
    });

    const context = await loadDisponibilidadeContext(
      scopeWhere,
      agendamento.profissionalId,
      dateKey,
      agendamentoId,
    );

    if (!context) {
      return { success: false, message: "Profissional não encontrado." };
    }

    const duracaoMinutos = getDuracaoTotal(agendamento);

    const validacaoRegras = validarRegrasFuncionamentoAgendamento({
      dateKey,
      horaInicio,
      duracaoMinutos,
      horariosFuncionamento,
      horarioConfig,
      profissionalAlmoco: context.profissional,
      nicho: account.nicho,
    });

    if (!validacaoRegras.valido) {
      return { success: false, message: validacaoRegras.message };
    }

    const validacaoDataHora = validarDataHoraAgendamento(dateKey, horaInicio);
    if (!validacaoDataHora.valido) {
      return { success: false, message: validacaoDataHora.message };
    }

    const conferirHorario = (ctx: NonNullable<typeof context>) => validarHorarioDisponivel({
      dateKey,
      horaInicio,
      duracaoMinutos,
      horariosTrabalho: horariosEfetivosProfissional(
        ctx.profissional,
        ctx.horariosFuncionamento,
      ),
      horariosFuncionamento: ctx.horariosFuncionamento,
      bloqueios: ctx.bloqueios,
      agendamentos: ctx.agendamentos,
      excludeAgendamentoId: agendamentoId,
      regras: regrasAgendaUnidade(
        horarioConfig,
        ctx.profissional,
        agendamento.itens.length > 0
          ? agendamento.itens.map((item) => item.servico)
          : agendamento.servico
            ? [agendamento.servico]
            : [],
      ),
      nicho: account.nicho,
    });
    const validacao = conferirHorario(context);

    if (!validacao.disponivel) {
      return {
        success: false,
        message: validacao.motivo ?? "Horário indisponível.",
      };
    }

    const dataHoraInicio = combineDateAndTimeBR(dateKey, horaInicio);
    const dataHoraFim = addMinutes(dataHoraInicio, duracaoMinutos);

    await prisma.$transaction(async (tx) => {
      await travarAgenda(tx, agendamento.profissionalId);
      const atual = await loadDisponibilidadeContext(scopeWhere, agendamento.profissionalId, dateKey, agendamentoId, tx);
      if (!atual || !conferirHorario(atual).disponivel) {
        throw new HorarioOcupadoError("Esse horário acabou de ser preenchido. Escolha outro.");
      }
      await tx.agendamento.update({
        where: { id: agendamentoId },
        data: {
          dataHoraInicio,
          dataHoraFim,
          status: agendamento.status === "FALTOU" ? "CONFIRMADO" : agendamento.status,
        },
      });

      if (agendamento.status !== "COMPARECEU") {
        await estornarMovimentosFinanceirosDoAgendamento(tx, {
          accountId: account.id,
          agendamentoId,
        });
      }
    });

    revalidateAgenda(tenantSlug);

    const whatsappDados = buildWhatsAppDadosAgendamento(
      agendamento.cliente,
      getNomeServicos(agendamento),
      dateKey,
      horaInicio,
    );
    const envio = await tentarEnviarWhatsAppAgendamento(
      agendamento.unidadeId ?? (scopeType === "unidade" ? scopeId : null),
      "remarcar",
      whatsappDados,
    );

    return {
      success: true,
      message: envio.whatsappEnvio.sucesso
        ? "Agendamento remarcado e cliente avisado no WhatsApp!"
        : "Agendamento remarcado com sucesso!",
      whatsapp: envio.whatsapp,
      whatsappEnvio: envio.whatsappEnvio,
    };
  } catch (e) {
    return {
      success: false,
      message: e instanceof HorarioOcupadoError ? e.message : "Não foi possível remarcar o agendamento. Tente novamente.",
    };
  }
}

export type OpcoesStatusAgendamento = {
  /** Gravada na receita do COMPARECEU (Pix, Dinheiro, Débito, Crédito). */
  formaPagamento?: string;
  /** Cancelamento: false não manda o aviso automático no WhatsApp. */
  avisarCliente?: boolean;
};

export async function atualizarStatusAgendamento(
  tenantSlug: string,
  agendamentoId: string,
  status: StatusAgendamento,
  opcoes: OpcoesStatusAgendamento = {},
): Promise<AtualizarStatusAgendamentoResult> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);
    const unidadeId = await getUnidadeIdForCreate(account.id);

    const agendamento = await prisma.agendamento.findFirst({
      where: { id: agendamentoId, ...scopeWhere },
      include: { servico: true, cliente: true, profissional: true, itens: { include: { servico: true } } },
    });

    if (!agendamento) {
      return { success: false, message: "Agendamento não encontrado." };
    }

    if (status === "COMPARECEU") {
      let cobertoPlano = false;

      await prisma.$transaction(async (tx) => {
        await tx.agendamento.update({
          where: { id: agendamentoId },
          data: {
            status: "COMPARECEU",
            atendidoEm: agendamento.atendidoEm ?? new Date(),
          },
        });

        await registrarProximoRetornoPet(tx, {
          petId: agendamento.petId,
          unidadeId: agendamento.unidadeId ?? unidadeId,
          concluidoEm: new Date(),
        });

        const temItens = (agendamento.itens?.length ?? 0) > 0;
        const usoExistente = await tx.planoUso.findFirst({
          where: { agendamentoId },
        });

        if (temItens || usoExistente) {
          cobertoPlano = temItens
            ? agendamento.itens!.some(
                (item) => item.cobertoPlano || item.cobertoPacote,
              )
            : Boolean(usoExistente);
        } else {
          const { processarUsoPlanoNoAgendamento } = await import(
            "@/lib/planos-agendamento"
          );
          const cobertura = await processarUsoPlanoNoAgendamento(tx, {
            accountId: account.id,
            agendamentoId,
            clienteId: agendamento.clienteId,
            servicoId: agendamento.servicoId ?? agendamento.servico?.id ?? "",
          });
          cobertoPlano = cobertura.cobertoPlano;
        }

        if (
          statusAgendamentoGeraReceita(status) &&
          !cobertoPlano &&
          Number(agendamento.precoCobrado) > 0
        ) {
          const receitaExistente = await tx.movimentoFinanceiro.findFirst({
            where: {
              accountId: account.id,
              agendamentoId,
              origem: "AGENDAMENTO",
              tipo: "RECEITA",
            },
          });

          if (!receitaExistente) {
            await tx.movimentoFinanceiro.create({
              data: {
                accountId: account.id,
                unidadeId,
                tipo: "RECEITA",
                origem: "AGENDAMENTO",
                agendamentoId,
                profissionalId: agendamento.profissionalId,
                descricao: `${getNomeServicos(agendamento)} — ${agendamento.cliente.nome}`,
                valor: agendamento.precoCobrado,
                data: new Date(),
                formaPagamento: opcoes.formaPagamento ?? null,
              },
            });
          } else if (opcoes.formaPagamento && !receitaExistente.formaPagamento) {
            await tx.movimentoFinanceiro.update({
              where: { id: receitaExistente.id },
              data: { formaPagamento: opcoes.formaPagamento },
            });
          }
        }

        const comissaoPct = agendamento.profissional.percentualComissao
          ? Number(agendamento.profissional.percentualComissao)
          : 0;

        if (!agendamento.comissaoLancada) {
          const itensComissao = (agendamento.itens ?? []).map((item) => ({
            cobertoPlano: item.cobertoPlano,
            valor: Number(item.valor),
            servico: {
              comissaoFixaPlano: item.servico.comissaoFixaPlano
                ? Number(item.servico.comissaoFixaPlano)
                : null,
            },
          }));

          const { valorComissao, usaComissaoFixa } = calcularComissaoCompareceu({
            itens: itensComissao.length > 0 ? itensComissao : undefined,
            precoCobrado: Number(agendamento.precoCobrado),
            cobertoPlanoLegado: cobertoPlano,
            servicoLegado: agendamento.servico
              ? {
                  comissaoFixaPlano: agendamento.servico.comissaoFixaPlano
                    ? Number(agendamento.servico.comissaoFixaPlano)
                    : null,
                }
              : null,
            percentualComissao: comissaoPct,
          });

          const percentualSnapshot =
            usaComissaoFixa || comissaoPct <= 0 ? null : comissaoPct;

          if (valorComissao > 0) {
            const cpfPrestador = agendamento.profissional.cpf ?? null;

            const comissaoExistente = await tx.movimentoFinanceiro.findFirst({
              where: {
                accountId: account.id,
                agendamentoId,
                origem: "AGENDAMENTO",
                tipo: "DESPESA",
              },
            });

            if (!comissaoExistente) {
              await tx.movimentoFinanceiro.create({
                data: {
                  accountId: account.id,
                  unidadeId,
                  tipo: "DESPESA",
                  origem: "AGENDAMENTO",
                  agendamentoId,
                  profissionalId: agendamento.profissionalId,
                  descricao: `Comissão — ${agendamento.profissional.nome} — ${getNomeServicos(agendamento)}`,
                  valor: valorComissao,
                  data: new Date(),
                  categoria: "Comissão",
                  cpfPrestador,
                  dedutivel: Boolean(cpfPrestador),
                  percentualComissaoAplicado: percentualSnapshot,
                },
              });
            } else if (
              comissaoExistente.percentualComissaoAplicado === null &&
              percentualSnapshot !== null
            ) {
              await tx.movimentoFinanceiro.update({
                where: { id: comissaoExistente.id },
                data: { percentualComissaoAplicado: percentualSnapshot },
              });
            }

            await tx.agendamento.update({
              where: { id: agendamentoId },
              data: {
                comissaoLancada: true,
                comissaoValor: valorComissao,
                percentualComissaoAplicado: percentualSnapshot,
              },
            });
          }
        }
      });

      revalidateAgenda(tenantSlug);
      revalidatePainel(tenantSlug);
      revalidateFinanceiroFromAgenda(tenantSlug);
      revalidateAtendimentosFromAgenda(tenantSlug);
      return {
        success: true,
        message: cobertoPlano
          ? "Comparecimento registrado — serviço coberto por plano ou pacote."
          : "Comparecimento registrado e receita lançada.",
        cobertoPlano,
      };
    }

    if (status === "CANCELADO") {
      await prisma.$transaction(async (tx) => {
        if (agendamento.status !== "COMPARECEU") {
          await restaurarPacotesSessoesDoAgendamento(tx, agendamento.itens ?? []);
        }

        await estornarMovimentosFinanceirosDoAgendamento(tx, {
          accountId: account.id,
          agendamentoId,
        });

        await tx.agendamento.update({
          where: { id: agendamentoId },
          data: {
            status,
            comissaoLancada: false,
            comissaoValor: null,
            percentualComissaoAplicado: null,
          },
        });
      });
    } else {
      await prisma.$transaction(async (tx) => {
        if (status === "FALTOU" && agendamento.status !== "COMPARECEU") {
          await estornarMovimentosFinanceirosDoAgendamento(tx, {
            accountId: account.id,
            agendamentoId,
          });
        }
        await tx.agendamento.update({
          where: { id: agendamentoId },
          data: { status },
        });
      });
    }

    revalidateAgenda(tenantSlug);
    revalidatePainel(tenantSlug);
    revalidateAtendimentosFromAgenda(tenantSlug);
    if (status === "CANCELADO" || status === "FALTOU") {
      revalidateFinanceiroFromAgenda(tenantSlug);
    }

    const messages: Record<StatusAgendamento, string> = {
      CONFIRMADO: "Agendamento confirmado.",
      AGUARDANDO: "Status atualizado.",
      COMPARECEU: "",
      FALTOU: "Falta registrada.",
      CANCELADO: "Agendamento cancelado.",
    };

    if (status === "CANCELADO" && opcoes.avisarCliente === false) {
      return { success: true, message: messages[status] };
    }

    if (status === "CANCELADO") {
      const whatsappDados = buildWhatsAppDadosAgendamento(
        agendamento.cliente,
        getNomeServicos(agendamento),
        toDateKeyBR(agendamento.dataHoraInicio),
        formatarHora(agendamento.dataHoraInicio),
      );
      const envio = await tentarEnviarWhatsAppAgendamento(
        agendamento.unidadeId ?? unidadeId,
        "cancelar",
        whatsappDados,
      );

      return {
        success: true,
        message: envio.whatsappEnvio.sucesso
          ? "Agendamento cancelado e cliente avisado no WhatsApp."
          : messages[status],
        whatsapp: envio.whatsapp,
        whatsappEnvio: envio.whatsappEnvio,
      };
    }

    return {
      success: true,
      message: messages[status],
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar o status.",
    };
  }
}

export async function criarBloqueioRapido(
  tenantSlug: string,
  _prevState: AgendaActionState,
  formData: FormData,
): Promise<AgendaActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = bloqueioRapidoSchema.safeParse(
    parseBloqueioRapidoFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhere(scopeId, scopeType);

    const profissional = await prisma.profissional.findFirst({
      where: { id: data.profissionalId, ...scopeWhere, ativo: true },
    });

    if (!profissional) {
      return { success: false, message: "Profissional não encontrado." };
    }

    await prisma.bloqueioAgenda.create({
      data: {
        profissionalId: data.profissionalId,
        dataInicio: combineDateAndTimeBR(data.dateKey, data.horaInicio),
        dataFim: combineDateAndTimeBR(data.dateKey, data.horaFim),
        motivo: "IMPREVISTO",
        observacao: data.observacao || null,
      },
    });

    revalidateAgenda(tenantSlug);

    return { success: true, message: "Bloqueio criado com sucesso!" };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar o bloqueio. Tente novamente.",
    };
  }
}

const folgaSchema = z.object({
  dias: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .min(1, "Escolha pelo menos um dia.")
    .max(60, "No máximo 60 dias de uma vez."),
  todos: z.boolean(),
  profissionalId: z.string().optional(),
  tipo: z.enum(["FOLGA", "FERIADO"]).default("FOLGA"),
  observacao: z.string().trim().max(200).optional(),
});

/**
 * "Folga ou feriado": fecha um ou mais dias inteiros de uma vez, pra toda a
 * equipe ou um profissional. Cada profissional ganha o próprio bloqueio (o
 * bloqueio da agenda é por profissional), mas é uma ação só pro dono.
 */
export async function criarFolga(
  tenantSlug: string,
  entrada: unknown,
): Promise<AgendaActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = folgaSchema.safeParse(entrada);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Confira os dias." };
  }
  const data = parsed.data;
  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhere(scopeId, scopeType);
    const profissionais = await prisma.profissional.findMany({
      where: {
        ...scopeWhere,
        ativo: true,
        ...(data.todos ? {} : { id: data.profissionalId ?? "" }),
      },
      select: { id: true },
    });
    if (profissionais.length === 0) {
      return { success: false, message: "Profissional não encontrado." };
    }
    const dias = [...new Set(data.dias)].sort();
    await prisma.bloqueioAgenda.createMany({
      data: profissionais.flatMap((p) =>
        dias.map((d) => ({
          profissionalId: p.id,
          dataInicio: startOfDayBR(d),
          dataFim: endOfDayBR(d),
          motivo: data.tipo,
          observacao: data.observacao || null,
        })),
      ),
    });
    revalidateAgenda(tenantSlug);
    revalidatePath(getTenantAppPath(tenantSlug, "/hospedagem"));
    const rotulo = data.tipo === "FERIADO" ? "Feriado" : "Folga";
    return {
      success: true,
      message:
        dias.length === 1
          ? `${rotulo} marcada: ${formatarDataCurta(dias[0])}.`
          : `${rotulo} marcada em ${dias.length} dias.`,
    };
  } catch {
    return { success: false, message: "Não foi possível marcar a folga. Tente novamente." };
  }
}
