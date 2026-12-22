"use server";

import { atualizarStatusAgendamento } from "@/actions/tenant/agenda";
import { requireTenantUserAction } from "@/lib/auth-guards";
import {
  addMinutes,
  endOfDayBR,
  formatarHora,
  startOfDayBR,
  toDateKeyBR,
} from "@/lib/agenda-date";
import {
  calcularStatusVisual,
  formatarTempoRelativo,
  matchesFiltroStatus,
  type FiltroStatusAtendimento,
  type StatusVisualAtendimento,
  type TipoEntradaAtendimento,
} from "@/lib/atendimento-status";
import {
  getDuracaoTotal,
  getNomeServicos,
  getServicosDoAgendamento,
  type AgendamentoServicosInput,
} from "@/lib/agendamento-servicos";
import {
  buscarPlanoAtivoCliente,
  criarAgendamentoMultiServico,
  type PlanoCobriuResposta,
} from "@/lib/agendamento-criacao";
import {
  PET_SELECT_RESUMO,
  mapPetResumo,
  type PetResumoAgendamento,
  resolverPetParaAgendamento,
  unidadeAtualEhPetshop,
} from "@/lib/petshop-agendamento";
import { filtroHorariosDaUnidade } from "@/lib/hospedagem";
import { prisma } from "@/lib/prisma";
import { resolverPessoaGlobal } from "@/lib/resolver-pessoa-global";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  getUnidadeIdForCreate,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { getTenantAppPath } from "@/lib/tenant-paths";
import {
  criarAtendimentoRapidoSchema,
  parseCriarAtendimentoRapidoFormData,
} from "@/lib/validations/atendimento";
import type { StatusAgendamento } from "@/generated/prisma/client";
import { revalidatePath } from "next/cache";

export type ServicoDetalheItem = {
  id: string;
  nome: string;
  valor: number;
  duracaoMinutos: number;
  cobertoPlano: boolean;
};

export type ProdutoVendidoItem = {
  id: string;
  nome: string;
  quantidade: number;
  total: number;
};

export type AtendimentoItem = {
  id: string;
  dataHoraInicio: string;
  dataHoraFim: string;
  horaInicio: string;
  clienteNome: string;
  clienteTelefone: string;
  clienteId: string;
  servicoNome: string;
  servicoId: string | null;
  servicoDuracaoMinutos: number;
  servicosDetalhe: ServicoDetalheItem[];
  profissionalNome: string;
  profissionalId: string;
  status: StatusAgendamento;
  statusVisual: StatusVisualAtendimento;
  tempoRelativo: string;
  tipoEntrada: TipoEntradaAtendimento;
  chamadoEm: string | null;
  atendidoEm: string | null;
  pet: PetResumoAgendamento | null;
  enderecoBusca: string | null;
  instrucoesEspeciais: string | null;
  observacaoPet: string | null;
  produtosVendidos: ProdutoVendidoItem[];
  planoAtivo: PlanoAtivoItem | null;
  /** Valor que entra na receita ao concluir (já com plano/pacote). */
  precoCobrado: number;
};

export type PlanoAtivoItem = {
  assinaturaId: string;
  nome: string;
  /** Vinculado manualmente hoje — único caso em que dá para desvincular do card. */
  vinculadoHoje: boolean;
  /** Pacote (plano com limite de usos): sessões que sobram. */
  sessoesRestantes: number | null;
  sessoesTotal: number | null;
};

export type AtendimentosHojeResult = {
  agendados: AtendimentoItem[];
  semHorario: AtendimentoItem[];
  resumo: {
    total: number;
    concluidos: number;
    aguardando: number;
    emAtendimento: number;
    cancelados: number;
  };
  dataHojeLabel: string;
};

export type AtendimentoActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
  planoCobriu?: PlanoCobriuResposta | null;
};

function revalidateAtendimentos(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/atendimentos"));
}

export async function iniciarAtendimentos(
  tenantSlug: string,
): Promise<AtendimentoActionState> {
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
    data: { atendimentosIniciado: true },
  });

  revalidateAtendimentos(tenantSlug);

  return {
    success: true,
    message: "Atendimentos iniciados com sucesso!",
  };
}

function formatarDataHojeLabel(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function mapAgendamentoToItem(
  agendamento: AgendamentoServicosInput & {
    id: string;
    dataHoraInicio: Date;
    dataHoraFim: Date;
    status: StatusAgendamento;
    tipoEntrada: string;
    chamadoEm: Date | null;
    atendidoEm: Date | null;
    cliente: { id: string; nome: string; telefone: string };
    profissional: { nome: string };
    profissionalId: string;
    pet?: Parameters<typeof mapPetResumo>[0];
    enderecoBusca?: string | null;
    instrucoesEspeciais?: string | null;
    observacaoPet?: string | null;
    precoCobrado?: unknown;
    vendasProduto?: Array<{
      id: string;
      quantidade: number;
      total: unknown;
      produto: { nome: string };
    }>;
  },
  agora: Date,
  planoAtivo: PlanoAtivoItem | null = null,
): AtendimentoItem {
  const statusVisual = calcularStatusVisual({
    status: agendamento.status,
    dataHoraInicio: agendamento.dataHoraInicio,
    chamadoEm: agendamento.chamadoEm,
    tipoEntrada: agendamento.tipoEntrada,
    agora,
  });

  return {
    id: agendamento.id,
    dataHoraInicio: agendamento.dataHoraInicio.toISOString(),
    dataHoraFim: agendamento.dataHoraFim.toISOString(),
    horaInicio: formatarHora(agendamento.dataHoraInicio),
    clienteNome: agendamento.cliente.nome,
    clienteTelefone: agendamento.cliente.telefone,
    clienteId: agendamento.cliente.id,
    servicoNome: getNomeServicos(agendamento),
    servicoId: getServicosDoAgendamento(agendamento)[0]?.id ?? agendamento.servicoId ?? null,
    servicoDuracaoMinutos: getDuracaoTotal(agendamento),
    servicosDetalhe: getServicosDoAgendamento(agendamento).map((s) => ({
      id: s.id,
      nome: s.nome,
      valor: s.valor,
      duracaoMinutos: s.duracaoMinutos,
      cobertoPlano: s.cobertoPlano,
    })),
    profissionalNome: agendamento.profissional.nome,
    profissionalId: agendamento.profissionalId,
    status: agendamento.status,
    statusVisual,
    tempoRelativo: formatarTempoRelativo(agendamento.dataHoraInicio, agora),
    tipoEntrada: (agendamento.tipoEntrada || "AGENDADO") as TipoEntradaAtendimento,
    chamadoEm: agendamento.chamadoEm?.toISOString() ?? null,
    atendidoEm: agendamento.atendidoEm?.toISOString() ?? null,
    pet: mapPetResumo(agendamento.pet),
    enderecoBusca: agendamento.enderecoBusca ?? null,
    instrucoesEspeciais: agendamento.instrucoesEspeciais ?? null,
    observacaoPet: agendamento.observacaoPet ?? null,
    produtosVendidos: (agendamento.vendasProduto ?? []).map((venda) => ({
      id: venda.id,
      nome: venda.produto.nome,
      quantidade: venda.quantidade,
      total: Number(venda.total),
    })),
    planoAtivo,
    precoCobrado: Number(agendamento.precoCobrado ?? 0),
  };
}

export async function buscarAtendimentosHoje(
  tenantSlug: string,
  options?: {
    profissionalId?: string;
    filtroStatus?: FiltroStatusAtendimento;
    busca?: string;
  },
): Promise<AtendimentosHojeResult> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const soHorarios = await filtroHorariosDaUnidade(unidadeId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const agora = new Date();
  const dateKey = toDateKeyBR(agora);
  const inicio = startOfDayBR(dateKey);
  const fim = endOfDayBR(dateKey);

  const busca = options?.busca?.trim().toLowerCase();

  const agendamentos = await prisma.agendamento.findMany({
    where: {
      ...scopeWhere,
      ...soHorarios,
      dataHoraInicio: { gte: inicio, lte: fim },
      ...(options?.profissionalId
        ? { profissionalId: options.profissionalId }
        : {}),
      ...(busca
        ? {
            OR: [
              { cliente: { nome: { contains: busca, mode: "insensitive" } } },
              { pet: { nome: { contains: busca, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: {
      cliente: true,
      profissional: true,
      servico: true,
      itens: { include: { servico: true } },
      pet: { select: PET_SELECT_RESUMO },
      vendasProduto: {
        include: { produto: { select: { nome: true } } },
        orderBy: { vendidoEm: "asc" },
      },
    },
    orderBy: { dataHoraInicio: "asc" },
  });

  const clienteIds = Array.from(new Set(agendamentos.map((a) => a.clienteId)));
  const assinaturasAtivas =
    clienteIds.length > 0
      ? await prisma.planoAssinatura.findMany({
          where: { ...scopeWhere, clienteId: { in: clienteIds }, status: "ATIVA" },
          include: { plano: { select: { nome: true, limiteUsos: true } } },
          orderBy: { criadoEm: "desc" },
        })
      : [];
  const planoPorCliente = new Map<string, PlanoAtivoItem>();
  for (const assinatura of assinaturasAtivas) {
    if (!planoPorCliente.has(assinatura.clienteId)) {
      planoPorCliente.set(assinatura.clienteId, {
        assinaturaId: assinatura.id,
        nome: assinatura.plano.nome,
        vinculadoHoje:
          assinatura.origem === "BARBEIRO" &&
          toDateKeyBR(assinatura.criadoEm) === dateKey,
        sessoesTotal: assinatura.plano.limiteUsos ?? null,
        sessoesRestantes:
          assinatura.plano.limiteUsos != null
            ? Math.max(0, assinatura.plano.limiteUsos - assinatura.usosConsumidos)
            : null,
      });
    }
  }

  const filtroStatus = options?.filtroStatus ?? "todos";
  const todos = agendamentos.map((a) =>
    mapAgendamentoToItem(a, agora, planoPorCliente.get(a.clienteId) ?? null),
  );
  const filtrados = todos.filter((item) =>
    matchesFiltroStatus(item.statusVisual, filtroStatus),
  );

  const agendados = filtrados.filter(
    (item) => item.tipoEntrada === "AGENDADO",
  );
  const semHorario = filtrados.filter(
    (item) =>
      item.tipoEntrada === "ENCAIXE" || item.tipoEntrada === "PRESENCIAL",
  );

  const resumo = {
    total: todos.length,
    concluidos: todos.filter((i) => i.statusVisual === "CONCLUIDO").length,
    aguardando: todos.filter((i) =>
      ["AGUARDANDO", "HORA_CHEGOU", "ATRASADO"].includes(i.statusVisual),
    ).length,
    emAtendimento: todos.filter((i) => i.statusVisual === "EM_ATENDIMENTO")
      .length,
    cancelados: todos.filter((i) =>
      ["CANCELADO", "FALTOU"].includes(i.statusVisual),
    ).length,
  };

  return {
    agendados,
    semHorario,
    resumo,
    dataHojeLabel: formatarDataHojeLabel(agora),
  };
}

export async function chamarCliente(
  tenantSlug: string,
  agendamentoId: string,
): Promise<AtendimentoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const agendamento = await prisma.agendamento.findFirst({
      where: { id: agendamentoId, ...scopeWhere },
    });

    if (!agendamento) {
      return { success: false, message: "Atendimento não encontrado." };
    }

    if (
      agendamento.status === "CANCELADO" ||
      agendamento.status === "COMPARECEU" ||
      agendamento.status === "FALTOU"
    ) {
      return { success: false, message: "Este atendimento não pode ser chamado." };
    }

    await prisma.agendamento.update({
      where: { id: agendamentoId },
      data: { chamadoEm: new Date() },
    });

    revalidateAtendimentos(tenantSlug);
    revalidatePath(getTenantAppPath(tenantSlug, "/agenda"));
    revalidatePath(getTenantAppPath(tenantSlug, "/painel"));

    return { success: true, message: "Cliente chamado para atendimento." };
  } catch {
    return { success: false, message: "Não foi possível chamar o cliente." };
  }
}

export async function concluirAtendimento(
  tenantSlug: string,
  agendamentoId: string,
  observacaoPet?: string,
  servicoIdsExtras: string[] = [],
  opcoes: { formaPagamento?: string } = {},
): Promise<AtendimentoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const agendamento = await prisma.agendamento.findFirst({
      where: { id: agendamentoId, ...scopeWhere },
      include: { cliente: { select: { nome: true } } },
    });

    if (!agendamento) {
      return { success: false, message: "Atendimento não encontrado." };
    }

    const extrasIds = [...new Set(servicoIdsExtras.filter(Boolean))];
    let extrasNomes: string[] = [];

    if (extrasIds.length > 0) {
      const extras = await prisma.servico.findMany({
        where: { id: { in: extrasIds }, ...scopeWhere, ativo: true },
      });
      extrasNomes = extras.map((servico) => servico.nome);
      const extraTotal = extras.reduce((acc, servico) => acc + Number(servico.preco), 0);

      await prisma.$transaction(async (tx) => {
        for (const servico of extras) {
          await tx.agendamentoItem.create({
            data: {
              agendamentoId,
              servicoId: servico.id,
              valor: servico.preco,
              duracaoMinutos: servico.duracaoMinutos,
            },
          });
        }

        if (extraTotal > 0) {
          await tx.agendamento.update({
            where: { id: agendamentoId },
            data: {
              precoCobrado: { increment: extraTotal },
              valorTotal: { increment: extraTotal },
            },
          });
        }
      });
    }

    await prisma.agendamento.update({
      where: { id: agendamentoId },
      data: {
        atendidoEm: new Date(),
        observacaoPet: observacaoPet?.trim() || undefined,
      },
    });

    const result = await atualizarStatusAgendamento(
      tenantSlug,
      agendamentoId,
      "COMPARECEU",
      { formaPagamento: opcoes.formaPagamento },
    );

    revalidateAtendimentos(tenantSlug);
    revalidatePath(getTenantAppPath(tenantSlug, "/financeiro"));

    const extraMsg =
      extrasNomes.length > 0 ? ` Extra: ${extrasNomes.join(", ")}.` : "";

    return {
      success: result.success,
      message: result.success
        ? `Atendimento concluído e receita lançada.${extraMsg}`
        : result.message,
    };
  } catch {
    return { success: false, message: "Não foi possível concluir o atendimento." };
  }
}

export async function marcarFaltouAtendimento(
  tenantSlug: string,
  agendamentoId: string,
): Promise<AtendimentoActionState> {
  const result = await atualizarStatusAgendamento(
    tenantSlug,
    agendamentoId,
    "FALTOU",
  );
  revalidateAtendimentos(tenantSlug);
  return { success: result.success, message: result.message };
}

export async function cancelarAtendimento(
  tenantSlug: string,
  agendamentoId: string,
): Promise<AtendimentoActionState> {
  const result = await atualizarStatusAgendamento(
    tenantSlug,
    agendamentoId,
    "CANCELADO",
  );
  revalidateAtendimentos(tenantSlug);
  return { success: result.success, message: result.message };
}

export async function criarAtendimentoRapido(
  tenantSlug: string,
  _prevState: AtendimentoActionState,
  formData: FormData,
): Promise<AtendimentoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = criarAtendimentoRapidoSchema.safeParse(
    parseCriarAtendimentoRapidoFormData(formData),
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

    const profissional = await prisma.profissional.findFirst({
      where: { id: data.profissionalId, ...scopeWhere, ativo: true },
    });

    if (!profissional) {
      return { success: false, message: "Profissional não encontrado." };
    }

    let clienteId = data.clienteId;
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
        },
      });
      clienteId = cliente.id;
      clienteNome = cliente.nome;
    } else {
      const cliente = await prisma.cliente.findFirst({
        where: { id: clienteId, ...scopeWhere },
      });
      if (!cliente) {
        return { success: false, message: "Cliente não encontrado." };
      }
      clienteNome = cliente.nome;
    }

    const agora = new Date();
    const dataHoraFim = addMinutes(agora, duracaoTotal);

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

    const { planoCobriu, pacoteCobriu } = await prisma.$transaction(async (tx) =>
      criarAgendamentoMultiServico(tx, {
        accountId: account.id,
        unidadeId,
        clienteId: clienteId!,
        clienteNome,
        profissionalId: data.profissionalId,
        servicoIds: data.servicoIds,
        servicos,
        dataHoraInicio: agora,
        dataHoraFim,
        status: "AGUARDANDO",
        origemCriacao: "RECEPCAO",
        tipoEntrada: data.tipoEntrada,
        chamadoEm: data.jaEmAtendimento ? agora : null,
        plano: planoAtivo,
        petId: petResult.petId,
        usarPacote: data.usarPacoteSessoes === true,
      }),
    );

    revalidateAtendimentos(tenantSlug);
    revalidatePath(getTenantAppPath(tenantSlug, "/agenda"));
    revalidatePath(getTenantAppPath(tenantSlug, "/painel"));
    revalidatePath(getTenantAppPath(tenantSlug, "/financeiro"));

    let message = `${clienteNome} entrou na fila.`;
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
      planoCobriu,
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar o atendimento. Tente novamente.",
    };
  }
}
