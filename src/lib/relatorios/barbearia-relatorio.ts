import { endOfDayBR, formatarHora, startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { getServicosDoAgendamento } from "@/lib/agendamento-servicos";
import { getMesAtualRange, getPeriodoAnteriorEquivalente } from "@/lib/financeiro-periodo";
import { isComparativoTemporalValido } from "@/lib/plataforma-insights-config";
import { prisma } from "@/lib/prisma";
import {
  buildComparativoTemporal,
  fetchMetricasComparativoPeriodo,
  type ComparativoTemporal,
} from "@/lib/relatorios/barbearia-comparativo-server";
import { buildClientesAnalise } from "@/lib/relatorios/barbearia-clientes-analise";
import { buildProdutosPlanosAnalise } from "@/lib/relatorios/barbearia-produtos-planos-analise";
import { buildScopeWhere, buildScopeWhereWithLegacy, resolveQueryScope } from "@/lib/unidade-scope";

/** Os números de Relatórios. A tela e o PDF leem daqui, pra nunca dizerem coisas diferentes. */
export async function montarRelatorio({
  accountId,
  de,
  ate,
  profissionalId = null,
}: {
  accountId: string;
  /** AAAA-MM-DD. Sem data, vale do começo do mês até agora. */
  de?: string | null;
  ate?: string | null;
  profissionalId?: string | null;
}) {
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const legacyScopeWhere = buildScopeWhereWithLegacy(accountId, scopeId, scopeType);

  const inicio = de ? startOfDayBR(de) : getMesAtualRange().inicio;
  const fim = ate ? endOfDayBR(ate) : new Date();

  const whereAgendamento = {
    ...legacyScopeWhere,
    dataHoraInicio: { gte: inicio, lte: fim },
    ...(profissionalId ? { profissionalId } : {}),
  };

  const whereFinanceiro = {
    ...scopeWhere,
    data: { gte: inicio, lte: fim },
    tipo: "RECEITA" as const,
    ...(profissionalId ? { agendamento: { profissionalId } } : {}),
  };

  const [
    agendamentos,
    movimentos,
    profissionais,
    avaliacoes,
    totalClientes,
    primeirosAgendamentos,
    totalAtendimentosHistorico,
    escopoCreatedAt,
  ] = await Promise.all([
    prisma.agendamento.findMany({
      where: whereAgendamento,
      include: {
        profissional: { select: { id: true, nome: true } },
        servico: {
          select: { id: true, nome: true, preco: true, duracaoMinutos: true },
        },
        itens: {
          include: {
            servico: {
              select: { id: true, nome: true, preco: true, duracaoMinutos: true },
            },
          },
        },
        cliente: { select: { id: true, nome: true } },
      },
      orderBy: { dataHoraInicio: "asc" },
    }),
    prisma.movimentoFinanceiro.findMany({
      where: whereFinanceiro,
      include: {
        agendamento: {
          include: {
            profissional: { select: { id: true, nome: true } },
            servico: { select: { nome: true } },
            itens: {
              include: { servico: { select: { id: true, nome: true } } },
            },
          },
        },
      },
    }),
    prisma.profissional.findMany({
      where: { ...scopeWhere, ativo: true },
      select: { id: true, nome: true },
    }),
    prisma.avaliacao.findMany({
      where: { ...legacyScopeWhere, criadaEm: { gte: inicio, lte: fim } },
      select: {
        nota: true,
        comentario: true,
        autorNome: true,
        criadaEm: true,
      },
    }),
    prisma.cliente.count({ where: legacyScopeWhere }),
    prisma.agendamento.groupBy({
      by: ["clienteId"],
      where: legacyScopeWhere,
      _min: { dataHoraInicio: true },
    }),
    prisma.agendamento.count({
      where: { ...legacyScopeWhere, status: "COMPARECEU" },
    }),
    unidadeId
      ? prisma.unidade.findFirst({
          where: { id: unidadeId, accountId, ativa: true },
          select: { createdAt: true },
        })
      : prisma.account.findUnique({
          where: { id: accountId },
          select: { createdAt: true },
        }),
  ]);

  const unidadeCreatedAt = escopoCreatedAt?.createdAt ?? null;
  const unidadeTemHistorico = totalAtendimentosHistorico > 0;
  const dataCriacaoUnidade = unidadeCreatedAt
    ? toDateKeyBR(unidadeCreatedAt)
    : null;

  const novosClientes = primeirosAgendamentos.filter((item) => {
    const primeiro = item._min.dataHoraInicio;
    return primeiro && primeiro >= inicio && primeiro <= fim;
  }).length;

  const totalAgendamentos = agendamentos.length;
  const confirmados = agendamentos.filter(
    (a) => a.status === "CONFIRMADO" || a.status === "COMPARECEU",
  ).length;
  const cancelados = agendamentos.filter((a) => a.status === "CANCELADO").length;
  const faltou = agendamentos.filter((a) => a.status === "FALTOU").length;
  const compareceu = agendamentos.filter((a) => a.status === "COMPARECEU").length;
  const absenteismo =
    totalAgendamentos > 0
      ? ((faltou / totalAgendamentos) * 100).toFixed(1)
      : "0";

  const receitaTotal = movimentos.reduce((sum, m) => sum + Number(m.valor), 0);
  // Só o dinheiro dos atendimentos: clube e produto não entram na média.
  const receitaAtendimentos = movimentos.reduce((sum, m) => sum + (m.origem === "AGENDAMENTO" ? Number(m.valor) : 0), 0);
  const ticketMedio = compareceu > 0 ? receitaAtendimentos / compareceu : 0;

  // Atendido, com preço e sem pagamento lançado.
  const comPagamento = new Set(movimentos.map((m) => m.agendamentoId));
  const semPagamento = agendamentos.filter((a) => a.status === "COMPARECEU" && Number(a.precoCobrado) > 0 && !comPagamento.has(a.id));
  const aReceber = { quantidade: semPagamento.length, valor: semPagamento.reduce((t, a) => t + Number(a.precoCobrado), 0) };

  // Seis meses até hoje, qualquer que seja o período escolhido lá em cima.
  const [anoHoje, mesHoje] = toDateKeyBR(new Date()).split("-").map(Number);
  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(anoHoje, mesHoje - 6 + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  const movimentosSemestre = await prisma.movimentoFinanceiro.findMany({
    where: { ...whereFinanceiro, data: { gte: startOfDayBR(`${meses[0]}-01`) } },
    select: { data: true, valor: true },
  });
  const receitaPorMes = new Map(meses.map((m) => [m, 0]));
  for (const m of movimentosSemestre) {
    const mes = toDateKeyBR(m.data).slice(0, 7);
    if (receitaPorMes.has(mes)) receitaPorMes.set(mes, receitaPorMes.get(mes)! + Number(m.valor));
  }
  const evolucaoMensal = meses.map((mes) => ({ mes, receita: receitaPorMes.get(mes)! }));

  const receitaPorDia: Record<string, number> = {};
  for (const m of movimentos) {
    const dia = toDateKeyBR(m.data);
    receitaPorDia[dia] = (receitaPorDia[dia] ?? 0) + Number(m.valor);
  }

  // Quantos horários foram atendidos em cada dia da semana e hora ("1-14" = segunda, 14h).
  const movimento: Record<string, number> = {};
  for (const a of agendamentos) {
    if (a.status !== "COMPARECEU") continue;
    const semana = new Date(`${toDateKeyBR(a.dataHoraInicio)}T12:00:00Z`).getUTCDay();
    const chave = `${semana}-${Number(formatarHora(a.dataHoraInicio).slice(0, 2))}`;
    movimento[chave] = (movimento[chave] ?? 0) + 1;
  }

  const servicosMap: Record<
    string,
    { nome: string; total: number; pagos: number; receita: number }
  > = {};

  for (const agendamento of agendamentos) {
    const servicos = getServicosDoAgendamento(agendamento);
    for (const servico of servicos) {
      if (!servicosMap[servico.id]) {
        servicosMap[servico.id] = {
          nome: servico.nome,
          total: 0,
          pagos: 0,
          receita: 0,
        };
      }
      // Marcado que não veio não conta como serviço feito.
      if (agendamento.status === "COMPARECEU") servicosMap[servico.id].total++;
    }
  }

  movimentos.forEach((m) => {
    if (!m.agendamento || m.origem !== "AGENDAMENTO") return;
    const servicos = getServicosDoAgendamento(m.agendamento).filter(
      (s) => !s.cobertoPlano,
    );
    if (servicos.length === 0) return;

    const valorPorServico = Number(m.valor) / servicos.length;
    for (const servico of servicos) {
      const entry = servicosMap[servico.id];
      if (entry) {
        entry.receita += valorPorServico;
        entry.pagos++;
      }
    }
  });

  const servicosRanking = Object.values(servicosMap)
    .filter((s) => s.total > 0 || s.receita > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  const profissionalMap: Record<
    string,
    { nome: string; atendimentos: number; receita: number }
  > = {};
  agendamentos.forEach((a) => {
    if (!a.profissional) return;
    if (!profissionalMap[a.profissional.id]) {
      profissionalMap[a.profissional.id] = {
        nome: a.profissional.nome,
        atendimentos: 0,
        receita: 0,
      };
    }
    if (a.status === "COMPARECEU") {
      profissionalMap[a.profissional.id].atendimentos++;
    }
  });

  movimentos.forEach((m) => {
    if (m.agendamento?.profissional) {
      const id = m.agendamento.profissional.id;
      if (profissionalMap[id]) {
        profissionalMap[id].receita += Number(m.valor);
      }
    }
  });

  const produtividadeProfissionais = Object.values(profissionalMap).sort(
    (a, b) => b.atendimentos - a.atendimentos,
  );

  const statusDistribuicao = [
    { nome: "Confirmado", valor: confirmados - compareceu, cor: "#22C55E" },
    { nome: "Compareceu", valor: compareceu, cor: "#1F5C3F" },
    { nome: "Cancelado", valor: cancelados, cor: "#EF4444" },
    { nome: "Faltou", valor: faltou, cor: "#F97316" },
    {
      nome: "Aguardando",
      valor: agendamentos.filter((a) => a.status === "AGUARDANDO").length,
      cor: "#D4A04E",
    },
  ].filter((s) => s.valor > 0);

  const notaMedia =
    avaliacoes.length > 0
      ? (
          avaliacoes.reduce((sum, a) => sum + a.nota, 0) / avaliacoes.length
        ).toFixed(1)
      : null;

  const [clientesAnalise, { produtosAnalise, planosAnalise }] = await Promise.all([
    buildClientesAnalise({
      scopeWhere: legacyScopeWhere,
      inicio,
      fim,
      profissionalId,
    }),
    buildProdutosPlanosAnalise({ scopeWhere, inicio, fim }),
  ]);

  const metricasAtuais = {
    receitaTotal,
    compareceu,
    clientesAtendidos: clientesAnalise.resumo.clientesAtendidosNoPeriodo,
    receitaComplementar:
      produtosAnalise.receitaProdutos + planosAnalise.receitaPlanos,
  };

  let comparativo: ComparativoTemporal = { valido: false };

  const periodoAnterior = getPeriodoAnteriorEquivalente({ inicio, fim, label: "" });

  if (isComparativoTemporalValido(periodoAnterior.inicio, unidadeCreatedAt)) {
    const metricasAnteriores = await fetchMetricasComparativoPeriodo({
      scopeWhere,
      legacyScopeWhere,
      inicio: periodoAnterior.inicio,
      fim: periodoAnterior.fim,
      profissionalId,
    });
    comparativo = buildComparativoTemporal(metricasAtuais, metricasAnteriores);
  }

  return {
    periodo: { inicio: inicio.toISOString(), fim: fim.toISOString() },
    unidadeTemHistorico,
    dataCriacaoUnidade,
    metricas: {
      totalAgendamentos,
      confirmados,
      cancelados,
      faltou,
      compareceu,
      absenteismo,
      receitaTotal,
      ticketMedio,
      aReceber,
      novosClientes,
      totalClientes,
      notaMedia,
      totalAvaliacoes: avaliacoes.length,
    },
    evolucaoMensal,
    receitaPorDia,
    movimento,
    servicosRanking,
    produtividadeProfissionais,
    statusDistribuicao,
    profissionais,
    clientesAnalise,
    produtosAnalise,
    planosAnalise,
    comparativo,
  };
}

export type Relatorio = Awaited<ReturnType<typeof montarRelatorio>>;
