"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import {
  formatarPercentualComissao,
  resolverPercentualComissaoSnapshot,
  resolverValorComissaoAgendamento,
} from "@/lib/comissao-profissional";
import { CATEGORIAS_DESPESA_GRUPOS } from "@/lib/financeiro-categorias";
import { endOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { formatarData, formatarMoeda } from "@/lib/format";
import {
  LIMITE_MEI_PADRAO,
  MESES_NOMES,
} from "@/lib/fiscal-constants";
import {
  calcularVariacaoPercentual,
  getComparacaoDoMesAtual,
  getMesAnteriorRange,
  getPeriodoAnteriorEquivalente,
  getUltimosMeses,
  resolveFiltroPeriodo,
  partesBR,
  startOfMonth,
  endOfMonth,
  type FiltroPeriodo,
} from "@/lib/financeiro-periodo";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  getUnidadeIdForCreate,
  resolveQueryScope,
  type ScopeWhere,
} from "@/lib/unidade-scope";
import { getTenantAppPath } from "@/lib/tenant-paths";
import {
  contaRecorrenteSchema,
  dataInputToDate,
  diaVencimentoParaData,
  movimentoManualSchema,
  parseContaRecorrenteFormData,
  parseMovimentoManualFormData,
} from "@/lib/validations/financeiro";
import { revalidatePath } from "next/cache";

export type FinanceiroActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type MovimentoFinanceiroItem = {
  id: string;
  data: string;
  dataInput: string;
  descricao: string;
  tipo: "RECEITA" | "DESPESA";
  origem: "AGENDAMENTO" | "MANUAL" | "PRODUTO" | "PLANO";
  profissionalId: string | null;
  profissionalNome: string | null;
  valor: string;
  categoria: string | null;
  tipoReceita: string | null;
  fornecedor: string | null;
  formaPagamento: string | null;
  observacao: string | null;
  recorrenteId: string | null;
  numeroNF: string | null;
  cnpjFornecedor: string | null;
  cpfPrestador: string | null;
  dedutivel: boolean;
};

export type RankingProfissionalItem = {
  profissionalId: string;
  profissionalNome: string;
  atendimentos: number;
  receita: string;
  percentualComissao: string | null;
  valorComissao: string;
  valorLiquido: string;
  comissaoLancada: boolean;
};

export type ContaRecorrenteItem = {
  id: string;
  nome: string;
  categoria: string;
  valor: string;
  diaVencimento: number;
  ativo: boolean;
  descricao: string | null;
};

export type AlertaMEI = {
  ativo: boolean;
  receitaAnoAtual?: number;
  limiteAnual?: number;
  percentual?: number;
  mesEstimadoLimite?: string | null;
  status?: "ok" | "atencao" | "critico";
};

function mapMovimento(
  movimento: Awaited<
    ReturnType<typeof prisma.movimentoFinanceiro.findMany>
  >[number] & {
    profissional?: { nome: string } | null;
  },
): MovimentoFinanceiroItem {
  return {
    id: movimento.id,
    data: formatarData(movimento.data),
    dataInput: toDateKeyBR(movimento.data),
    descricao: movimento.descricao,
    tipo: movimento.tipo,
    origem: movimento.origem,
    profissionalId: movimento.profissionalId,
    profissionalNome: movimento.profissional?.nome ?? null,
    valor: movimento.valor.toString(),
    categoria: movimento.categoria,
    tipoReceita: movimento.tipoReceita,
    fornecedor: movimento.fornecedor,
    formaPagamento: movimento.formaPagamento,
    observacao: movimento.observacao,
    recorrenteId: movimento.recorrenteId,
    numeroNF: movimento.numeroNF,
    cnpjFornecedor: movimento.cnpjFornecedor,
    cpfPrestador: movimento.cpfPrestador,
    dedutivel: movimento.dedutivel,
  };
}

async function montarRankingProfissional(
  scopeWhere: ScopeWhere,
  inicio: Date,
  fim: Date,
) {
  const [agendamentos, receitaPorProfissional, profissionais] =
    await Promise.all([
      prisma.agendamento.findMany({
        where: {
          ...scopeWhere,
          status: "COMPARECEU",
          dataHoraInicio: { gte: inicio, lte: fim },
        },
        select: {
          profissionalId: true,
          precoCobrado: true,
          comissaoValor: true,
          comissaoLancada: true,
          percentualComissaoAplicado: true,
        },
      }),
      prisma.movimentoFinanceiro.groupBy({
        by: ["profissionalId"],
        where: {
          ...scopeWhere,
          tipo: "RECEITA",
          profissionalId: { not: null },
          data: { gte: inicio, lte: fim },
        },
        _sum: { valor: true },
      }),
      prisma.profissional.findMany({
        where: scopeWhere,
        select: { id: true, nome: true, percentualComissao: true },
      }),
    ]);

  const profissionaisMap = new Map(
    profissionais.map((item) => [item.id, item]),
  );

  type ComissaoAgregada = {
    atendimentos: number;
    valorComissao: number;
    percentuais: Set<number>;
    comissaoPendente: boolean;
  };

  const comissaoPorProfissional = new Map<string, ComissaoAgregada>();

  for (const agendamento of agendamentos) {
    const profissional = profissionaisMap.get(agendamento.profissionalId);
    const percentualCadastro = profissional?.percentualComissao
      ? Number(profissional.percentualComissao)
      : null;
    const percentualAplicado = agendamento.percentualComissaoAplicado
      ? Number(agendamento.percentualComissaoAplicado)
      : null;
    const percentualEfetivo = resolverPercentualComissaoSnapshot(
      percentualAplicado,
      percentualCadastro,
    );
    const valorComissao = resolverValorComissaoAgendamento(
      Number(agendamento.precoCobrado),
      agendamento.comissaoValor ? Number(agendamento.comissaoValor) : null,
      percentualAplicado,
      percentualCadastro,
    );

    const existente = comissaoPorProfissional.get(agendamento.profissionalId) ?? {
      atendimentos: 0,
      valorComissao: 0,
      percentuais: new Set<number>(),
      comissaoPendente: false,
    };

    existente.atendimentos += 1;
    existente.valorComissao += valorComissao;

    if (percentualEfetivo !== null && percentualEfetivo > 0) {
      existente.percentuais.add(percentualEfetivo);
      if (valorComissao > 0 && !agendamento.comissaoLancada) {
        existente.comissaoPendente = true;
      }
    }

    comissaoPorProfissional.set(agendamento.profissionalId, existente);
  }

  const rankingMap = new Map<string, RankingProfissionalItem>();

  for (const [profissionalId, comissao] of comissaoPorProfissional) {
    const profissional = profissionaisMap.get(profissionalId);
    const percentual =
      comissao.percentuais.size === 1
        ? Array.from(comissao.percentuais)[0]
        : null;

    rankingMap.set(profissionalId, {
      profissionalId,
      profissionalNome: profissional?.nome ?? "—",
      atendimentos: comissao.atendimentos,
      receita: "0.00",
      percentualComissao: formatarPercentualComissao(percentual),
      valorComissao: comissao.valorComissao.toFixed(2),
      valorLiquido: (0 - comissao.valorComissao).toFixed(2),
      comissaoLancada: !comissao.comissaoPendente,
    });
  }

  for (const item of receitaPorProfissional) {
    if (!item.profissionalId) continue;

    const profissional = profissionaisMap.get(item.profissionalId);
    const receitaNum = Number(item._sum.valor ?? 0);
    const comissao = comissaoPorProfissional.get(item.profissionalId);
    const valorComissao = comissao?.valorComissao ?? 0;
    const existente = rankingMap.get(item.profissionalId);

    if (existente) {
      existente.receita = receitaNum.toFixed(2);
      existente.valorLiquido = (receitaNum - valorComissao).toFixed(2);
      continue;
    }

    rankingMap.set(item.profissionalId, {
      profissionalId: item.profissionalId,
      profissionalNome: profissional?.nome ?? "—",
      atendimentos: 0,
      receita: receitaNum.toFixed(2),
      percentualComissao: null,
      valorComissao: "0.00",
      valorLiquido: receitaNum.toFixed(2),
      comissaoLancada: true,
    });
  }

  return Array.from(rankingMap.values()).sort(
    (a, b) => Number(b.receita) - Number(a.receita),
  );
}

function revalidateFinanceiro(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/financeiro"));
}

async function sumarizarPeriodo(scopeWhere: ScopeWhere, inicio: Date, fim: Date) {
  const movimentos = await prisma.movimentoFinanceiro.groupBy({
    by: ["tipo"],
    where: {
      ...scopeWhere,
      data: { gte: inicio, lte: fim },
    },
    _sum: { valor: true },
  });

  const receita =
    Number(
      movimentos.find((item) => item.tipo === "RECEITA")?._sum.valor ?? 0,
    ) || 0;
  const despesa =
    Number(
      movimentos.find((item) => item.tipo === "DESPESA")?._sum.valor ?? 0,
    ) || 0;

  return { receita, despesa, saldo: receita - despesa };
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

async function contarClientesAtendidos(
  scopeWhere: ScopeWhere,
  inicio: Date,
  fim: Date,
) {
  return prisma.agendamento.count({
    where: {
      ...scopeWhere,
      status: "COMPARECEU",
      dataHoraInicio: { gte: inicio, lte: fim },
    },
  });
}

async function calcularTotalComissoes(
  scopeWhere: ScopeWhere,
  inicio: Date,
  fim: Date,
) {
  const resultado = await prisma.movimentoFinanceiro.aggregate({
    where: {
      ...scopeWhere,
      tipo: "DESPESA",
      origem: "AGENDAMENTO",
      categoria: "Comissão",
      data: { gte: inicio, lte: fim },
    },
    _sum: { valor: true },
  });

  return Number(resultado._sum.valor ?? 0);
}

/**
 * Gera a despesa do MÊS CORRENTE de cada conta recorrente (fixa) ativa, uma
 * vez por mês. Nunca retroativo: conta cadastrada hoje não cria os meses que
 * já passaram, e mês que ficou sem abrir o Financeiro não é preenchido depois.
 */
async function gerarDespesasRecorrentes(
  accountId: string,
  scopeWhere: ScopeWhere,
) {
  const unidadeId = await getUnidadeIdForCreate(accountId);
  const agora = new Date();
  const { ano: anoAtual, mes: mesAtual } = partesBR(agora);

  const contasPendentes = await prisma.contaRecorrente.findMany({
    where: {
      ...scopeWhere,
      ativo: true,
      // Conta variável (água, luz) só entra quando o dono diz o valor do mês.
      valorVariavel: false,
      // Sem NOT(mês = X AND ano = Y): com mês/ano nulos (conta nunca gerada)
      // o SQL descarta a linha. O "já gerada" é conferido no laço abaixo.
      OR: [
        { ultimaGeracaoMes: null },
        { ultimaGeracaoAno: null },
        { ultimaGeracaoMes: { not: mesAtual } },
        { ultimaGeracaoAno: { not: anoAtual } },
      ],
    },
  });

  if (contasPendentes.length === 0) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    for (const conta of contasPendentes) {
      // Marca o mês antes de lançar: com duas abas abertas juntas, a segunda
      // espera esta linha e encontra o mês já feito, sem lançar em dobro.
      const { count } = await tx.contaRecorrente.updateMany({
        where: {
          id: conta.id,
          OR: [
            { ultimaGeracaoMes: null },
            { ultimaGeracaoAno: null },
            { ultimaGeracaoMes: { not: mesAtual } },
            { ultimaGeracaoAno: { not: anoAtual } },
          ],
        },
        data: { ultimaGeracaoMes: mesAtual, ultimaGeracaoAno: anoAtual },
      });
      if (count === 0) continue;

      const dataVencimento = diaVencimentoParaData(
        mesAtual,
        anoAtual,
        conta.diaVencimento,
      );

      const existente = await tx.movimentoFinanceiro.findFirst({
        where: {
          ...scopeWhere,
          recorrenteId: conta.id,
          tipo: "DESPESA",
          data: {
            gte: startOfMonth(anoAtual, mesAtual),
            lte: endOfMonth(anoAtual, mesAtual),
          },
        },
      });

      if (!existente) {
        await tx.movimentoFinanceiro.create({
          data: {
            accountId,
            unidadeId,
            tipo: "DESPESA",
            origem: "MANUAL",
            descricao: conta.nome,
            valor: conta.valor,
            data: dataVencimento,
            categoria: conta.categoria,
            observacao: conta.descricao,
            recorrenteId: conta.id,
          },
        });
      }
    }
  });
}

function agruparDespesasPorGrupo(
  despesasPorCategoria: Array<{ categoria: string | null; _sum: { valor: unknown } }>,
) {
  const grupoTotais = new Map<string, number>();

  for (const item of despesasPorCategoria) {
    if (!item.categoria) continue;
    const valor = Number(item._sum.valor ?? 0);
    const grupo =
      CATEGORIAS_DESPESA_GRUPOS.find((g) =>
        g.categorias.includes(item.categoria as never),
      )?.grupo ?? "Outros";
    grupoTotais.set(grupo, (grupoTotais.get(grupo) ?? 0) + valor);
  }

  return Array.from(grupoTotais.entries())
    .map(([grupo, valor]) => ({ grupo, valor }))
    .sort((a, b) => b.valor - a.valor);
}

async function montarResumoTexto(
  scopeWhere: ScopeWhere,
  inicio: Date,
  fim: Date,
  receita: number,
  lucroLiquido: number,
  ranking: RankingProfissionalItem[],
) {
  const temMovimentos = await prisma.movimentoFinanceiro.count({
    where: { ...scopeWhere, data: { gte: inicio, lte: fim } },
  });

  if (temMovimentos === 0) {
    return "Nenhum movimento registrado neste período.";
  }

  const partes: string[] = [];

  partes.push(
    `Receita de ${formatarMoeda(receita)} no período, com lucro líquido de ${formatarMoeda(lucroLiquido)}.`,
  );

  const servicoMaisVendido = await prisma.agendamento.groupBy({
    by: ["servicoId"],
    where: {
      ...scopeWhere,
      status: "COMPARECEU",
      dataHoraInicio: { gte: inicio, lte: fim },
    },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 1,
  });

  if (servicoMaisVendido.length > 0 && servicoMaisVendido[0].servicoId) {
    const servico = await prisma.servico.findUnique({
      where: { id: servicoMaisVendido[0].servicoId },
      select: { nome: true },
    });
    if (servico) {
      partes.push(
        `Serviço mais vendido: ${servico.nome} (${servicoMaisVendido[0]._count.id} atendimentos).`,
      );
    }
  }

  const topProfissional = ranking[0];
  if (topProfissional && Number(topProfissional.receita) > 0) {
    partes.push(
      `Profissional com maior faturamento: ${topProfissional.profissionalNome} (${formatarMoeda(topProfissional.receita)}).`,
    );
  }

  const despesasPorCategoria = await prisma.movimentoFinanceiro.groupBy({
    by: ["categoria"],
    where: {
      ...scopeWhere,
      tipo: "DESPESA",
      categoria: { not: null },
      data: { gte: inicio, lte: fim },
    },
    _sum: { valor: true },
  });

  if (despesasPorCategoria.length > 0) {
    const despesasPorGrupo = agruparDespesasPorGrupo(despesasPorCategoria);
    const totalDespesa = despesasPorGrupo.reduce((acc, g) => acc + g.valor, 0);
    const maiorGrupo = despesasPorGrupo[0];

    if (maiorGrupo && totalDespesa > 0) {
      const percentual = Math.round((maiorGrupo.valor / totalDespesa) * 100);
      partes.push(
        `Maior categoria de despesa: ${maiorGrupo.grupo} (${formatarMoeda(maiorGrupo.valor)}, ${percentual}% do total).`,
      );
    }
  }

  const hoje = new Date();
  hoje.setHours(12, 0, 0, 0);
  const { ano: anoAtual, mes: mesAtual } = partesBR(new Date());

  const contasAtivas = await prisma.contaRecorrente.findMany({
    where: { ...scopeWhere, ativo: true },
    orderBy: { diaVencimento: "asc" },
  });

  let proximaConta: (typeof contasAtivas)[number] | null = null;
  let diasAteVencimento = Infinity;

  for (const conta of contasAtivas) {
    let dataVenc = diaVencimentoParaData(mesAtual, anoAtual, conta.diaVencimento);
    if (dataVenc < hoje) {
      const proxMes = mesAtual === 12 ? 1 : mesAtual + 1;
      const proxAno = mesAtual === 12 ? anoAtual + 1 : anoAtual;
      dataVenc = diaVencimentoParaData(proxMes, proxAno, conta.diaVencimento);
    }
    const diffDias = Math.ceil(
      (dataVenc.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24),
    );
    if (diffDias < diasAteVencimento) {
      diasAteVencimento = diffDias;
      proximaConta = conta;
    }
  }

  if (proximaConta) {
    const textoDias =
      diasAteVencimento === 0
        ? "hoje"
        : diasAteVencimento === 1
          ? "amanhã"
          : `em ${diasAteVencimento} dias`;
    partes.push(
      `Próximo vencimento: ${proximaConta.nome} ${textoDias} (${formatarMoeda(proximaConta.valor.toString())}).`,
    );
  }

  return partes.join(" ");
}

async function calcularAlertaMEI(
  accountId: string,
  unidadeId: string | null,
  scopeWhere: ScopeWhere,
): Promise<AlertaMEI> {
  if (!unidadeId) {
    return { ativo: false };
  }

  const unidade = await prisma.unidade.findUnique({
    where: { id: unidadeId },
    select: {
      tipoJuridico: true,
      regimeTributario: true,
    },
  });

  if (!unidade) {
    return { ativo: false };
  }

  const isMEI =
    unidade.tipoJuridico === "MEI" || unidade.regimeTributario === "MEI";

  if (!isMEI) {
    return { ativo: false };
  }

  const agora = new Date();
  const { ano: anoAtual, mes: mesAtual } = partesBR(agora);
  const inicioAno = startOfMonth(anoAtual, 1);
  const fimHoje = endOfDayBR(toDateKeyBR(agora));

  const receitaAgg = await prisma.movimentoFinanceiro.aggregate({
    where: {
      ...scopeWhere,
      tipo: "RECEITA",
      data: { gte: inicioAno, lte: fimHoje },
    },
    _sum: { valor: true },
  });

  const receitaAnoAtual = Number(receitaAgg._sum.valor ?? 0);
  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: { limiteAnualMEI: true },
  });

  const limiteAnual = Number(
    account?.limiteAnualMEI ?? LIMITE_MEI_PADRAO,
  );
  const percentual =
    limiteAnual > 0 ? (receitaAnoAtual / limiteAnual) * 100 : 0;

  const mesesDecorridos = mesAtual;
  const receitaMediaMensal =
    mesesDecorridos > 0 ? receitaAnoAtual / mesesDecorridos : 0;

  let mesEstimadoLimite: string | null = null;

  if (receitaMediaMensal > 0 && receitaAnoAtual < limiteAnual) {
    const mesesParaLimite = Math.ceil(
      (limiteAnual - receitaAnoAtual) / receitaMediaMensal,
    );
    const mesEstimado = mesAtual + mesesParaLimite;
    const anoEstimado = anoAtual + Math.floor((mesEstimado - 1) / 12);
    const mesNoAno = ((mesEstimado - 1) % 12) + 1;
    mesEstimadoLimite = `${MESES_NOMES[mesNoAno - 1]}/${anoEstimado}`;
  }

  let status: "ok" | "atencao" | "critico" = "ok";
  if (percentual > 90) {
    status = "critico";
  } else if (percentual >= 70) {
    status = "atencao";
  }

  return {
    ativo: true,
    receitaAnoAtual,
    limiteAnual,
    percentual,
    mesEstimadoLimite,
    status,
  };
}

export async function buscarDadosFinanceiros(
  tenantSlug: string,
  filtro: FiltroPeriodo,
) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(
    account.id,
  );
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  await gerarDespesasRecorrentes(account.id, scopeWhere);

  const periodo = resolveFiltroPeriodo(filtro);
  const periodoAnterior =
    filtro.tipo === "mes-atual"
      ? getComparacaoDoMesAtual()
      : filtro.tipo === "mes-anterior"
        ? getMesAnteriorRange(periodo.inicio)
        : getPeriodoAnteriorEquivalente(periodo);

  const [
    atual,
    anterior,
    movimentos,
    mesesGrafico,
    ranking,
    receitaPorOrigem,
    clientesAtendidos,
    despesasPorCategoria,
    contasRecorrentes,
    alertaMEI,
    totalComissoes,
  ] = await Promise.all([
    sumarizarPeriodo(scopeWhere, periodo.inicio, periodo.fim),
    sumarizarPeriodo(scopeWhere, periodoAnterior.inicio, periodoAnterior.fim),
    prisma.movimentoFinanceiro.findMany({
      where: {
        ...scopeWhere,
        data: { gte: periodo.inicio, lte: periodo.fim },
      },
      include: { profissional: true },
      orderBy: [{ data: "desc" }, { id: "desc" }],
    }),
    Promise.all(
      getUltimosMeses(6).map(async ({ year, month, label }) => {
        const inicio = startOfMonth(year, month);
        const fim = endOfMonth(year, month);
        const resumo = await sumarizarPeriodo(scopeWhere, inicio, fim);
        return { mes: label, receita: resumo.receita, despesa: resumo.despesa };
      }),
    ),
    montarRankingProfissional(scopeWhere, periodo.inicio, periodo.fim),
    calcularReceitaPorOrigem(scopeWhere, periodo.inicio, periodo.fim),
    contarClientesAtendidos(scopeWhere, periodo.inicio, periodo.fim),
    prisma.movimentoFinanceiro.groupBy({
      by: ["categoria"],
      where: {
        ...scopeWhere,
        tipo: "DESPESA",
        categoria: { not: null },
        data: { gte: periodo.inicio, lte: periodo.fim },
      },
      _sum: { valor: true },
    }),
    prisma.contaRecorrente.findMany({
      where: scopeWhere,
      orderBy: [{ ativo: "desc" }, { diaVencimento: "asc" }],
    }),
    calcularAlertaMEI(account.id, unidadeId, scopeWhere),
    calcularTotalComissoes(scopeWhere, periodo.inicio, periodo.fim),
  ]);

  const comparadoCom =
    filtro.tipo === "mes-atual"
      ? periodoAnterior.label
      : filtro.tipo === "mes-anterior"
        ? `mês de ${periodoAnterior.label}`
        : "período anterior";
  const lucroLiquido = atual.receita - atual.despesa;
  const lucroLiquidoAnterior = anterior.receita - anterior.despesa;
  const ticketMedio =
    clientesAtendidos > 0 ? receitaPorOrigem.servicos / clientesAtendidos : 0;

  const despesasPorGrupo = agruparDespesasPorGrupo(despesasPorCategoria);

  const resumoTexto = await montarResumoTexto(
    scopeWhere,
    periodo.inicio,
    periodo.fim,
    atual.receita,
    lucroLiquido,
    ranking,
  );

  return {
    periodo: {
      label: periodo.label,
      inicio: periodo.inicio.toISOString(),
      fim: periodo.fim.toISOString(),
    },
    resumo: {
      receita: atual.receita,
      despesa: atual.despesa,
      saldo: atual.saldo,
      lucroLiquido,
      ticketMedio,
      clientesAtendidos,
      totalComissoes,
      comparacaoReceita: calcularVariacaoPercentual(atual.receita, anterior.receita, comparadoCom),
      comparacaoDespesa: calcularVariacaoPercentual(atual.despesa, anterior.despesa, comparadoCom),
      comparacaoLucroLiquido: calcularVariacaoPercentual(
        lucroLiquido,
        lucroLiquidoAnterior,
        comparadoCom,
      ),
      receitaServicos: receitaPorOrigem.servicos,
      receitaProdutos: receitaPorOrigem.produtos,
      receitaPlanos: receitaPorOrigem.planos,
    },
    resumoTexto,
    grafico: mesesGrafico,
    despesasPorGrupo,
    receitaPorProfissional: ranking
      .filter((item) => Number(item.receita) > 0)
      .map((item) => ({
        nome: item.profissionalNome,
        receita: Number(item.receita),
      })),
    movimentos: movimentos.map(mapMovimento) satisfies MovimentoFinanceiroItem[],
    ranking,
    contasRecorrentes: contasRecorrentes.map((conta) => ({
      id: conta.id,
      nome: conta.nome,
      categoria: conta.categoria,
      valor: conta.valor.toString(),
      diaVencimento: conta.diaVencimento,
      ativo: conta.ativo,
      descricao: conta.descricao,
    })) satisfies ContaRecorrenteItem[],
    alertaMEI,
  };
}

export async function criarMovimentoManual(
  tenantSlug: string,
  _prevState: FinanceiroActionState,
  formData: FormData,
): Promise<FinanceiroActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = movimentoManualSchema.safeParse(
    parseMovimentoManualFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const {
    tipo,
    descricao,
    valor,
    data,
    profissionalId,
    categoria,
    tipoReceita,
    fornecedor,
    formaPagamento,
    observacao,
    recorrente,
    numeroNF,
    cnpjFornecedor,
    cpfPrestador,
    dedutivel,
  } = parsed.data;

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);

    if (profissionalId) {
      const { scopeId, scopeType } = await resolveQueryScope(account.id);
      const scopeWhere = buildScopeWhere(scopeId, scopeType);
      const profissional = await prisma.profissional.findFirst({
        where: { id: profissionalId, ...scopeWhere },
      });

      if (!profissional) {
        return { success: false, message: "Profissional não encontrado." };
      }
    }

    const dataMovimento = dataInputToDate(data);

    await prisma.$transaction(async (tx) => {
      let recorrenteId: string | null = null;

      if (tipo === "DESPESA" && recorrente && categoria) {
        const dia = dataMovimento.getDate();
        const conta = await tx.contaRecorrente.create({
          data: {
            accountId: account.id,
            unidadeId,
            nome: descricao,
            valor,
            categoria,
            diaVencimento: dia,
            descricao: observacao,
            ativo: true,
          },
        });
        recorrenteId = conta.id;
      }

      await tx.movimentoFinanceiro.create({
        data: {
          accountId: account.id,
          unidadeId,
          tipo,
          origem: "MANUAL",
          descricao,
          valor,
          data: dataMovimento,
          profissionalId,
          categoria: tipo === "DESPESA" ? categoria : null,
          tipoReceita: tipo === "RECEITA" ? tipoReceita : null,
          fornecedor: tipo === "DESPESA" ? fornecedor : null,
          formaPagamento,
          observacao,
          recorrenteId,
          numeroNF: tipo === "DESPESA" ? numeroNF : null,
          cnpjFornecedor: tipo === "DESPESA" ? cnpjFornecedor : null,
          cpfPrestador: tipo === "DESPESA" ? cpfPrestador : null,
          dedutivel:
            tipo === "DESPESA"
              ? dedutivel ||
                Boolean(numeroNF || cnpjFornecedor || cpfPrestador)
              : false,
        },
      });
    });

    revalidateFinanceiro(tenantSlug);

    return { success: true, message: "Lançamento criado com sucesso!" };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar o lançamento. Tente novamente.",
    };
  }
}

export async function editarMovimentoManual(
  tenantSlug: string,
  _prevState: FinanceiroActionState,
  formData: FormData,
): Promise<FinanceiroActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  const id = formData.get("id");

  if (typeof id !== "string" || !id) {
    return { success: false, message: "Lançamento não encontrado." };
  }

  const parsed = movimentoManualSchema.safeParse(
    parseMovimentoManualFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const {
    tipo,
    descricao,
    valor,
    data,
    profissionalId,
    categoria,
    tipoReceita,
    fornecedor,
    formaPagamento,
    observacao,
    numeroNF,
    cnpjFornecedor,
    cpfPrestador,
    dedutivel,
  } = parsed.data;

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const movimento = await prisma.movimentoFinanceiro.findFirst({
      where: { id, ...scopeWhere },
    });

    if (!movimento) {
      return { success: false, message: "Lançamento não encontrado." };
    }

    if (movimento.origem !== "MANUAL") {
      return {
        success: false,
        message: "Lançamentos automáticos não podem ser editados.",
      };
    }

    if (profissionalId) {
      const profissional = await prisma.profissional.findFirst({
        where: { id: profissionalId, ...scopeWhere },
      });

      if (!profissional) {
        return { success: false, message: "Profissional não encontrado." };
      }
    }

    await prisma.movimentoFinanceiro.update({
      where: { id },
      data: {
        tipo,
        descricao,
        valor,
        data: dataInputToDate(data),
        profissionalId,
        categoria: tipo === "DESPESA" ? categoria : null,
        tipoReceita: tipo === "RECEITA" ? tipoReceita : null,
        fornecedor: tipo === "DESPESA" ? fornecedor : null,
        formaPagamento,
        observacao,
        numeroNF: tipo === "DESPESA" ? numeroNF : null,
        cnpjFornecedor: tipo === "DESPESA" ? cnpjFornecedor : null,
        cpfPrestador: tipo === "DESPESA" ? cpfPrestador : null,
        dedutivel:
          tipo === "DESPESA"
            ? dedutivel || Boolean(numeroNF || cnpjFornecedor || cpfPrestador)
            : false,
      },
    });

    revalidateFinanceiro(tenantSlug);

    return { success: true, message: "Lançamento atualizado com sucesso!" };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar o lançamento. Tente novamente.",
    };
  }
}

export async function excluirMovimentoManual(
  tenantSlug: string,
  movimentoId: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const movimento = await prisma.movimentoFinanceiro.findFirst({
      where: { id: movimentoId, ...scopeWhere },
    });

    if (!movimento) {
      return { success: false, message: "Lançamento não encontrado." };
    }

    if (movimento.origem !== "MANUAL") {
      return {
        success: false,
        message: "Lançamentos automáticos não podem ser excluídos.",
      };
    }

    await prisma.movimentoFinanceiro.delete({ where: { id: movimentoId } });

    revalidateFinanceiro(tenantSlug);

    return { success: true, message: "Lançamento excluído." };
  } catch {
    return {
      success: false,
      message: "Não foi possível excluir o lançamento.",
    };
  }
}

export async function criarContaRecorrente(
  tenantSlug: string,
  _prevState: FinanceiroActionState,
  formData: FormData,
): Promise<FinanceiroActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = contaRecorrenteSchema.safeParse(
    parseContaRecorrenteFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);

    await prisma.contaRecorrente.create({
      data: {
        accountId: account.id,
        unidadeId,
        ...parsed.data,
      },
    });

    revalidateFinanceiro(tenantSlug);
    return { success: true, message: "Conta recorrente criada com sucesso!" };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar a conta recorrente.",
    };
  }
}

export async function editarContaRecorrente(
  tenantSlug: string,
  _prevState: FinanceiroActionState,
  formData: FormData,
): Promise<FinanceiroActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const id = formData.get("id");

  if (typeof id !== "string" || !id) {
    return { success: false, message: "Conta não encontrada." };
  }

  const parsed = contaRecorrenteSchema.safeParse(
    parseContaRecorrenteFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const conta = await prisma.contaRecorrente.findFirst({
      where: { id, ...scopeWhere },
    });

    if (!conta) {
      return { success: false, message: "Conta não encontrada." };
    }

    await prisma.contaRecorrente.update({
      where: { id },
      data: parsed.data,
    });

    revalidateFinanceiro(tenantSlug);
    return { success: true, message: "Conta recorrente atualizada!" };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar a conta recorrente.",
    };
  }
}

export async function toggleContaRecorrenteAtivo(
  tenantSlug: string,
  contaId: string,
  ativo: boolean,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const conta = await prisma.contaRecorrente.findFirst({
      where: { id: contaId, ...scopeWhere },
    });

    if (!conta) {
      return { success: false, message: "Conta não encontrada." };
    }

    await prisma.contaRecorrente.update({
      where: { id: contaId },
      data: { ativo },
    });

    revalidateFinanceiro(tenantSlug);
    return {
      success: true,
      message: ativo ? "Conta ativada." : "Conta desativada.",
    };
  } catch {
    return { success: false, message: "Não foi possível alterar o status." };
  }
}

export async function desbloquearFinanceiro(
  tenantSlug: string,
): Promise<FinanceiroActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const unidadeTargetId =
    unidadeId ?? (await getUnidadeIdForCreate(account.id));

  if (!unidadeTargetId) {
    return {
      success: false,
      message: "Não foi possível identificar a unidade ativa.",
    };
  }

  const temReceita = await prisma.movimentoFinanceiro.count({
    where: { ...scopeWhere, tipo: "RECEITA" },
  });

  if (temReceita === 0) {
    return {
      success: false,
      message: "O Financeiro é liberado quando entrar a primeira receita.",
    };
  }

  await prisma.unidade.update({
    where: { id: unidadeTargetId, accountId: account.id },
    data: { financeiroDesbloqueado: true },
  });

  revalidateFinanceiro(tenantSlug);

  return {
    success: true,
    message: "Financeiro liberado com sucesso!",
  };
}
