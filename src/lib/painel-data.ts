import {
  formatarHora,
  parseDateKey,
  startOfDayBR,
  endOfDayBR,
  toDateKey,
  toDateKeyBR,
} from "@/lib/agenda-date";
import {
  calcularStatusVisual,
  type StatusVisualAtendimento,
  type TipoEntradaAtendimento,
} from "@/lib/atendimento-status";
import { getNomeServicos } from "@/lib/agendamento-servicos";
import { prisma } from "@/lib/prisma";
import {
  PET_SELECT_RESUMO,
  mapPetResumo,
  unidadeAtualEhPetshop,
  type PetResumoAgendamento,
} from "@/lib/petshop-agendamento";
import type { PainelEsteticaExtras } from "@/lib/estetica-insights";
import { buscarExtrasEstetica } from "@/lib/estetica-painel-data";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  resolveQueryScope,
  type ScopeWhere,
} from "@/lib/unidade-scope";

const STATUS_PENDENTES_VISUAL: StatusVisualAtendimento[] = [
  "AGUARDANDO",
  "HORA_CHEGOU",
  "ATRASADO",
  "EM_ATENDIMENTO",
];

export type PainelAgendamentoHoje = {
  id: string;
  horaInicio: string;
  clienteNome: string;
  servicoNome: string;
  profissionalNome: string;
  statusVisual: StatusVisualAtendimento;
  tipoEntrada: TipoEntradaAtendimento;
  pet: PetResumoAgendamento | null;
};

export type PainelAlertas = {
  estoqueCritico: number;
  produtosCadastrados: number;
  planosVencendo: number;
  planosVencidos: number;
  avaliacoesHoje: number;
};

export type PainelPetsHoje = {
  total: number;
  compareceu: number;
  faltam: number;
  cancelados: number;
  progressoPercent: number;
};

export type PainelPetshopExtras = {
  petsHoje: PainelPetsHoje;
  retornosPendentes: number;
  vacinasAtrasadas: number;
  banhosHoje: number;
  tosasHoje: number;
  petsAtendidosMes: number;
};

export type { PainelEsteticaExtras };

export type PainelDashboardData = {
  hoje: {
    total: number;
    compareceu: number;
    faltam: number;
    cancelados: number;
    progressoPercent: number;
  };
  receitaHoje: {
    valor: number;
    comparacao: { texto: string; positivo: boolean };
    /** Receita ÷ atendimentos concluídos hoje (null sem atendimento). */
    ticketMedio: number | null;
    breakdown: {
      servicos: number;
      produtos: number;
      planos: number;
    };
  };
  proximoAtendimento: {
    clienteNome: string;
    servicoNome: string;
    profissionalNome: string;
    dataHoraLabel: string;
    tipoEntrada: TipoEntradaAtendimento;
  } | null;
  clienteDestaque: {
    nome: string;
    visitas: number;
  } | null;
  agendamentosPendentes: PainelAgendamentoHoje[];
  totalAgendamentosPendentes: number;
  alertas: PainelAlertas;
  isFimDeSemana: boolean;
  petshop: PainelPetshopExtras | null;
  estetica: PainelEsteticaExtras | null;
};

function isFimDeSemanaBR(dateKey: string) {
  const dia = parseDateKey(dateKey).getDay();
  return dia === 0 || dia === 6;
}

function formatarDataHoraProximoAtendimento(dataHoraInicio: Date, agora: Date) {
  const hojeKey = toDateKeyBR(agora);
  const agendamentoKey = toDateKeyBR(dataHoraInicio);
  const hora = formatarHora(dataHoraInicio);

  if (agendamentoKey === hojeKey) {
    return `Hoje, ${hora}`;
  }

  const amanha = new Date(agora);
  amanha.setDate(amanha.getDate() + 1);
  if (agendamentoKey === toDateKeyBR(amanha)) {
    return `Amanhã, ${hora}`;
  }

  const diaSemana = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    timeZone: "America/Sao_Paulo",
  })
    .format(dataHoraInicio)
    .replace(".", "")
    .trim();
  const diaMes = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(dataHoraInicio);

  return `${diaSemana.charAt(0).toUpperCase()}${diaSemana.slice(1)} ${diaMes}, ${hora}`;
}

const DIAS_SEMANA_COMPARACAO = [
  "domingo",
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
];

/**
 * Hoje vs. o mesmo dia da semana passada até este mesmo horário — comparar
 * o dia pela metade com a sexta passada inteira faria todo dia parecer ruim.
 */
function calcularComparacaoSemanaPassada(
  atual: number,
  semanaPassada: number,
  hojeKey: string,
) {
  const dia = parseDateKey(hojeKey).getDay();
  const referencia = `${dia === 0 || dia === 6 ? "o último" : "a última"} ${DIAS_SEMANA_COMPARACAO[dia]}`;

  if (semanaPassada === 0) {
    return {
      texto:
        atual === 0
          ? `Igual ${referencia.startsWith("o ") ? "ao" : "à"} ${referencia.slice(2)} até agora`
          : `${referencia.charAt(0).toUpperCase()}${referencia.slice(1)} não tinha receita a essa hora`,
      positivo: true,
    };
  }

  const variacao = ((atual - semanaPassada) / semanaPassada) * 100;
  const arrow = variacao >= 0 ? "↑" : "↓";

  return {
    texto: `${arrow} ${Math.abs(variacao).toFixed(0)}% vs ${referencia} até agora`,
    positivo: variacao >= 0,
  };
}

function getIntervaloUltimos7DiasIncluindoHoje(hojeKey: string) {
  const hoje = parseDateKey(hojeKey);
  const inicio = new Date(hoje);
  inicio.setDate(inicio.getDate() - 6);

  return {
    inicio: startOfDayBR(toDateKey(inicio)),
    fim: endOfDayBR(hojeKey),
  };
}

async function calcularReceitaServicos(
  scopeWhere: ScopeWhere,
  inicio: Date,
  fim: Date,
) {
  const [receitaAgendamentos, receitaManualServico] = await Promise.all([
    prisma.movimentoFinanceiro.aggregate({
      where: {
        ...scopeWhere,
        tipo: "RECEITA",
        origem: "AGENDAMENTO",
        data: { gte: inicio, lte: fim },
      },
      _sum: { valor: true },
    }),
    prisma.movimentoFinanceiro.aggregate({
      where: {
        ...scopeWhere,
        tipo: "RECEITA",
        origem: "MANUAL",
        tipoReceita: "SERVICO",
        data: { gte: inicio, lte: fim },
      },
      _sum: { valor: true },
    }),
  ]);

  return (
    Number(receitaAgendamentos._sum.valor ?? 0) +
    Number(receitaManualServico._sum.valor ?? 0)
  );
}

async function calcularReceitaPorOrigem(
  scopeWhere: ScopeWhere,
  inicio: Date,
  fim: Date,
) {
  const [servicos, produtos, planos] = await Promise.all([
    calcularReceitaServicos(scopeWhere, inicio, fim),
    prisma.movimentoFinanceiro.aggregate({
      where: {
        ...scopeWhere,
        tipo: "RECEITA",
        origem: "PRODUTO",
        data: { gte: inicio, lte: fim },
      },
      _sum: { valor: true },
    }),
    prisma.movimentoFinanceiro.aggregate({
      where: {
        ...scopeWhere,
        tipo: "RECEITA",
        origem: "PLANO",
        data: { gte: inicio, lte: fim },
      },
      _sum: { valor: true },
    }),
  ]);

  return {
    servicos,
    produtos: Number(produtos._sum.valor ?? 0),
    planos: Number(planos._sum.valor ?? 0),
  };
}

async function calcularReceitaTotal(
  scopeWhere: ScopeWhere,
  inicio: Date,
  fim: Date,
) {
  const result = await prisma.movimentoFinanceiro.aggregate({
    where: {
      ...scopeWhere,
      tipo: "RECEITA",
      data: { gte: inicio, lte: fim },
    },
    _sum: { valor: true },
  });

  return Number(result._sum.valor ?? 0);
}

async function buscarAlertas(
  scopeWhere: ScopeWhere,
  legacyScopeWhere: ReturnType<typeof buildScopeWhereWithLegacy>,
  inicioHoje: Date,
  fimHoje: Date,
): Promise<PainelAlertas> {
  const agora = new Date();
  const em7dias = new Date(agora);
  em7dias.setDate(em7dias.getDate() + 7);
  const ha7dias = new Date(agora);
  ha7dias.setDate(ha7dias.getDate() - 7);

  const [produtos, planosVencendo, planosVencidos, avaliacoesHoje] =
    await Promise.all([
      prisma.produto.findMany({
        where: { ...scopeWhere, ativo: true },
        select: { estoque: true, estoqueMinimo: true },
      }),
      prisma.planoAssinatura.count({
        where: {
          ...scopeWhere,
          status: "ATIVA",
          fimEm: { gte: agora, lte: em7dias },
        },
      }),
      prisma.planoAssinatura.count({
        where: {
          ...scopeWhere,
          status: "VENCIDA",
          fimEm: { lte: ha7dias },
        },
      }),
      prisma.avaliacao.count({
        where: {
          ...legacyScopeWhere,
          criadaEm: { gte: inicioHoje, lte: fimHoje },
        },
      }),
    ]);

  return {
    estoqueCritico: produtos.filter((p) => p.estoque <= p.estoqueMinimo).length,
    produtosCadastrados: produtos.length,
    planosVencendo,
    planosVencidos,
    avaliacoesHoje,
  };
}

function petWhereDoEscopo(
  accountId: string,
  scopeId: string,
  scopeType: "unidade" | "account",
) {
  if (scopeType === "unidade") {
    return { unidadeId: scopeId };
  }
  return { unidade: { accountId } };
}

function resumoPetsHoje(
  agendamentos: Array<{ petId: string | null; status: string; dataHoraInicio: Date }>,
  agora: Date,
): PainelPetsHoje {
  const comPet = agendamentos.filter((a) => a.petId);
  const compareceu = comPet.filter((a) => a.status === "COMPARECEU");
  const cancelados = comPet.filter((a) => a.status === "CANCELADO");
  const faltam = comPet.filter(
    (a) =>
      (a.status === "CONFIRMADO" || a.status === "AGUARDANDO") &&
      a.dataHoraInicio > agora,
  );
  const totalAtivo = comPet.length - cancelados.length;

  return {
    total: comPet.length,
    compareceu: compareceu.length,
    faltam: faltam.length,
    cancelados: cancelados.length,
    progressoPercent:
      totalAtivo > 0 ? Math.round((compareceu.length / totalAtivo) * 100) : 0,
  };
}

async function buscarExtrasPetshop(
  accountId: string,
  scopeId: string,
  scopeType: "unidade" | "account",
  inicioHoje: Date,
  agora: Date,
  agendamentosHoje: Array<{
    petId: string | null;
    status: string;
    dataHoraInicio: Date;
    servico?: { nome: string } | null;
  }>,
): Promise<PainelPetshopExtras> {
  const petWhere = petWhereDoEscopo(accountId, scopeId, scopeType);

  const [retornosPendentes, vacinasAtrasadas] = await Promise.all([
    prisma.pet.count({
      where: {
        ...petWhere,
        proximoRetorno: { lt: inicioHoje },
        agendamentos: {
          none: {
            dataHoraInicio: { gte: agora },
            status: { notIn: ["CANCELADO", "FALTOU"] },
          },
        },
      },
    }),
    prisma.pet.count({
      where: {
        ...petWhere,
        vacinas: {
          some: { proximaDose: { lt: inicioHoje } },
        },
      },
    }),
  ]);

  const inicioMes = new Date(inicioHoje);
  inicioMes.setDate(1);
  const petsAtendidosMes = await prisma.agendamento.count({
    where: {
      ...buildScopeWhereWithLegacy(accountId, scopeId, scopeType),
      status: "COMPARECEU",
      dataHoraInicio: { gte: inicioMes, lt: agora },
      petId: { not: null },
    },
  });

  const ativosHoje = agendamentosHoje.filter(
    (item) => item.status !== "CANCELADO" && item.status !== "FALTOU",
  );

  return {
    petsHoje: resumoPetsHoje(agendamentosHoje, agora),
    retornosPendentes,
    vacinasAtrasadas,
    banhosHoje: ativosHoje.filter((item) =>
      (item.servico?.nome ?? "").toLowerCase().includes("banho"),
    ).length,
    tosasHoje: ativosHoje.filter((item) =>
      (item.servico?.nome ?? "").toLowerCase().includes("tosa"),
    ).length,
    petsAtendidosMes,
  };
}

export async function getPainelDashboardData(
  accountId: string,
): Promise<PainelDashboardData> {
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const legacyScopeWhere = buildScopeWhereWithLegacy(accountId, scopeId, scopeType);
  const [isPetshop, unidadeAtual] = await Promise.all([
    unidadeAtualEhPetshop(accountId, unidadeId),
    unidadeId
      ? prisma.unidade.findFirst({
          where: { id: unidadeId, accountId },
          select: { nicho: true },
        })
      : Promise.resolve(null),
  ]);
  const isEstetica = unidadeAtual?.nicho === "ESTETICA";

  const agora = new Date();
  const hojeKey = toDateKeyBR(agora);
  const inicioHoje = startOfDayBR(hojeKey);
  const fimHoje = endOfDayBR(hojeKey);
  const em7dias = new Date(agora);
  em7dias.setDate(em7dias.getDate() + 7);
  const umaSemanaAtras = new Date(agora.getTime() - 7 * 86_400_000);
  const { inicio: inicioSemana, fim: fimSemana } =
    getIntervaloUltimos7DiasIncluindoHoje(hojeKey);

  const [
    agendamentosHoje,
    proximoRaw,
    receitaBreakdownHoje,
    receitaTotalHoje,
    receitaSemanaPassadaAteAgora,
    visitasSemana,
    alertas,
  ] = await Promise.all([
    prisma.agendamento.findMany({
      where: {
        ...legacyScopeWhere,
        dataHoraInicio: { gte: inicioHoje, lte: fimHoje },
      },
      include: {
        cliente: true,
        profissional: true,
        servico: true,
        pet: { select: PET_SELECT_RESUMO },
      },
      orderBy: { dataHoraInicio: "asc" },
    }),
    prisma.agendamento.findFirst({
      where: {
        ...legacyScopeWhere,
        status: { in: ["CONFIRMADO", "AGUARDANDO"] },
        dataHoraInicio: { gt: agora, lte: em7dias },
      },
      include: {
        cliente: true,
        profissional: true,
        servico: true,
      },
      orderBy: { dataHoraInicio: "asc" },
    }),
    calcularReceitaPorOrigem(scopeWhere, inicioHoje, fimHoje),
    calcularReceitaTotal(scopeWhere, inicioHoje, fimHoje),
    calcularReceitaTotal(
      scopeWhere,
      startOfDayBR(toDateKeyBR(umaSemanaAtras)),
      umaSemanaAtras,
    ),
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: {
        ...legacyScopeWhere,
        status: "COMPARECEU",
        dataHoraInicio: {
          gte: inicioSemana,
          lte: fimSemana,
        },
      },
      _count: { id: true },
      _max: { dataHoraInicio: true },
      orderBy: { _count: { id: "desc" } },
    }),
    buscarAlertas(scopeWhere, legacyScopeWhere, inicioHoje, fimHoje),
  ]);

  const compareceu = agendamentosHoje.filter((a) => a.status === "COMPARECEU");
  const cancelados = agendamentosHoje.filter((a) => a.status === "CANCELADO");
  const faltam = agendamentosHoje.filter(
    (a) =>
      (a.status === "CONFIRMADO" || a.status === "AGUARDANDO") &&
      a.dataHoraInicio > agora,
  );

  const totalAtivo = agendamentosHoje.length - cancelados.length;
  const progressoPercent =
    totalAtivo > 0 ? Math.round((compareceu.length / totalAtivo) * 100) : 0;

  const agendamentosComStatus = agendamentosHoje.map((agendamento) => {
    const statusVisual = calcularStatusVisual({
      status: agendamento.status,
      dataHoraInicio: agendamento.dataHoraInicio,
      chamadoEm: agendamento.chamadoEm,
      tipoEntrada: agendamento.tipoEntrada,
      agora,
    });

    return {
      id: agendamento.id,
      horaInicio: formatarHora(agendamento.dataHoraInicio),
      clienteNome: agendamento.cliente.nome,
      servicoNome: getNomeServicos(agendamento),
      profissionalNome: agendamento.profissional.nome,
      statusVisual,
      tipoEntrada: (agendamento.tipoEntrada || "AGENDADO") as TipoEntradaAtendimento,
      dataHoraInicio: agendamento.dataHoraInicio,
      pet: mapPetResumo(agendamento.pet),
    };
  });

  const pendentesOrdenados = agendamentosComStatus
    .filter((item) => STATUS_PENDENTES_VISUAL.includes(item.statusVisual))
    .sort(
      (a, b) => a.dataHoraInicio.getTime() - b.dataHoraInicio.getTime(),
    );

  const totalAgendamentosPendentes = pendentesOrdenados.length;
  const agendamentosPendentes = pendentesOrdenados
    .slice(0, 5)
    .map(({ dataHoraInicio: _, ...item }) => item);

  let clienteDestaque: PainelDashboardData["clienteDestaque"] = null;

  if (visitasSemana.length > 0) {
    const maxVisitas = visitasSemana[0]._count.id;
    const candidatos = visitasSemana.filter((v) => v._count.id === maxVisitas);
    const escolhido = candidatos.sort((a, b) => {
      const dataA = a._max.dataHoraInicio?.getTime() ?? 0;
      const dataB = b._max.dataHoraInicio?.getTime() ?? 0;
      return dataB - dataA;
    })[0];

    const cliente = await prisma.cliente.findFirst({
      where: { id: escolhido.clienteId, ...legacyScopeWhere },
      select: { nome: true },
    });

    if (cliente) {
      clienteDestaque = {
        nome: cliente.nome,
        visitas: maxVisitas,
      };
    }
  }

  return {
    hoje: {
      total: agendamentosHoje.length,
      compareceu: compareceu.length,
      faltam: faltam.length,
      cancelados: cancelados.length,
      progressoPercent,
    },
    receitaHoje: {
      valor: receitaTotalHoje,
      comparacao: calcularComparacaoSemanaPassada(
        receitaTotalHoje,
        receitaSemanaPassadaAteAgora,
        hojeKey,
      ),
      ticketMedio:
        compareceu.length > 0 ? receitaTotalHoje / compareceu.length : null,
      breakdown: receitaBreakdownHoje,
    },
    proximoAtendimento: proximoRaw
      ? {
          clienteNome: proximoRaw.cliente.nome,
          servicoNome: getNomeServicos(proximoRaw),
          profissionalNome: proximoRaw.profissional.nome,
          dataHoraLabel: formatarDataHoraProximoAtendimento(
            proximoRaw.dataHoraInicio,
            agora,
          ),
          tipoEntrada: (proximoRaw.tipoEntrada ||
            "AGENDADO") as TipoEntradaAtendimento,
        }
      : null,
    clienteDestaque,
    agendamentosPendentes,
    totalAgendamentosPendentes,
    alertas,
    isFimDeSemana: isFimDeSemanaBR(hojeKey),
    petshop: isPetshop
      ? await buscarExtrasPetshop(
          accountId,
          scopeId,
          scopeType,
          inicioHoje,
          agora,
          agendamentosHoje,
        )
      : null,
    estetica: isEstetica
      ? await buscarExtrasEstetica(accountId, hojeKey)
      : null,
  };
}
