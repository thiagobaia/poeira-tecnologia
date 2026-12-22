import { getServicosDoAgendamento } from "@/lib/agendamento-servicos";
import { formatarMoeda } from "@/lib/format";
import { PLATAFORMA_INSIGHTS_CONFIG } from "@/lib/plataforma-insights-config";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  resolveQueryScope,
} from "@/lib/unidade-scope";

const CFG = PLATAFORMA_INSIGHTS_CONFIG;

type ServicoCatalogo = {
  id: string;
  nome: string;
  categoria: string | null;
  descricao: string | null;
  imagemUrl: string | null;
  preco: number;
  duracaoMinutos: number;
  ativo: boolean;
};

type AgregadoServico = {
  id: string;
  nome: string;
  categoria: string | null;
  preco: number;
  duracaoMinutos: number;
  agendamentos: number;
  minutosOcupados: number;
  receita: number;
};

export type PlataformaInsightModo = "deterministico" | "inteligente";

export type MelhorRetornoInsight = {
  servicoId: string;
  servicoNome: string;
  retornoPorMinuto: number;
  receitaTotal: number;
  agendamentos: number;
  minutosOcupados: number;
};

export type OportunidadeReajusteInsight = {
  servicoId: string;
  servicoNome: string;
  categoria: string;
  precoAtual: number;
  mediaCategoria: number;
  gapPercentual: number;
  taxaOcupacao: number;
  agendamentos: number;
};

export type ServicoDeclinioInsight = {
  servicoId: string;
  servicoNome: string;
  quedaPercentual: number;
  agendamentosAtual: number;
  agendamentosAnterior: number;
  custoOportunidade: number;
};

export type CatalogoIncompletoInsight = {
  servicoId: string;
  servicoNome: string;
  camposFaltando: ("foto" | "descricao" | "duracao" | "categoria")[];
  totalIncompletos: number;
};

export type ComboSugeridoInsight = {
  servicoAId: string;
  servicoANome: string;
  servicoBId: string;
  servicoBNome: string;
  clientesUnicos: number;
  ticketMedioEstimado: number;
  descontoSugeridoPercentual: number;
};

export type ComboCategoriaInsight = {
  categoriaA: string;
  categoriaB: string;
  servicoAId: string;
  servicoANome: string;
  servicoBId: string;
  servicoBNome: string;
};

export type PlataformaInsightSlot<T> = {
  modo: PlataformaInsightModo;
  pronto: true;
  dados: T | null;
  titulo: string;
  metrica: string;
  explicacao: string;
  acaoSugerida: string;
};

export type PlataformaInsightsData = {
  periodoLabel: string;
  melhorRetorno: PlataformaInsightSlot<MelhorRetornoInsight>;
  oportunidadeReajuste: PlataformaInsightSlot<OportunidadeReajusteInsight>;
  servicoCatalogo: PlataformaInsightSlot<CatalogoIncompletoInsight | ServicoDeclinioInsight>;
  comboSugerido: PlataformaInsightSlot<ComboSugeridoInsight | ComboCategoriaInsight>;
  temDadosSuficientes: boolean;
};

type AgendamentoInsight = {
  id: string;
  clienteId: string;
  dataHoraInicio: Date;
  status: string;
  precoCobrado: { toString(): string } | null;
  itens: {
    servicoId: string;
    duracaoMinutos: number;
    valor: { toString(): string };
    cobertoPlano: boolean;
    servico: { id: string; nome: string; duracaoMinutos: number; preco: { toString(): string } } | null;
  }[];
  servico: {
    id: string;
    nome: string;
    duracaoMinutos: number;
    preco: { toString(): string };
  } | null;
  servicoId: string | null;
};

type CampoCatalogo = CatalogoIncompletoInsight["camposFaltando"][number];

function subtrairDias(data: Date, dias: number): Date {
  const copia = new Date(data);
  copia.setDate(copia.getDate() - dias);
  return copia;
}

function normalizarCategoria(categoria: string | null | undefined): string {
  const valor = categoria?.trim();
  return valor && valor.length > 0 ? valor : "Outros";
}

function receitaServicoNoAgendamento(
  agendamento: AgendamentoInsight,
  servicoId: string,
): number {
  const servicos = getServicosDoAgendamento(agendamento);
  const alvo = servicos.find((s) => s.id === servicoId);
  if (!alvo || alvo.cobertoPlano) return 0;

  if (agendamento.itens.length > 0) {
    return alvo.valor;
  }

  const cobraveis = servicos.filter((s) => !s.cobertoPlano);
  const total = Number(agendamento.precoCobrado ?? 0);
  return cobraveis.length > 0 ? total / cobraveis.length : 0;
}

function servicosNoCatalogo(
  agendamento: AgendamentoInsight,
  catalogo: Map<string, ServicoCatalogo>,
) {
  return getServicosDoAgendamento(agendamento).filter(
    (s) => catalogo.has(s.id) && !s.cobertoPlano,
  );
}

function agregarPeriodo(
  agendamentos: AgendamentoInsight[],
  inicio: Date,
  fim: Date,
  catalogo: Map<string, ServicoCatalogo>,
): Map<string, AgregadoServico> {
  const mapa = new Map<string, AgregadoServico>();

  for (const agendamento of agendamentos) {
    if (agendamento.status !== "COMPARECEU") continue;
    if (agendamento.dataHoraInicio < inicio || agendamento.dataHoraInicio > fim) continue;

    for (const servico of servicosNoCatalogo(agendamento, catalogo)) {
      const cat = catalogo.get(servico.id)!;

      const existente = mapa.get(servico.id) ?? {
        id: servico.id,
        nome: cat.nome,
        categoria: cat.categoria,
        preco: cat.preco,
        duracaoMinutos: cat.duracaoMinutos,
        agendamentos: 0,
        minutosOcupados: 0,
        receita: 0,
      };

      existente.agendamentos += 1;
      existente.minutosOcupados += servico.duracaoMinutos;
      existente.receita += receitaServicoNoAgendamento(agendamento, servico.id);
      mapa.set(servico.id, existente);
    }
  }

  return mapa;
}

function camposFaltandoNoServico(servico: ServicoCatalogo): CampoCatalogo[] {
  const faltando: CampoCatalogo[] = [];
  if (!servico.imagemUrl?.trim()) faltando.push("foto");
  if (!servico.descricao?.trim()) faltando.push("descricao");
  if (!servico.duracaoMinutos || servico.duracaoMinutos <= 0) faltando.push("duracao");
  if (!servico.categoria?.trim()) faltando.push("categoria");
  return faltando;
}

function labelCampoCatalogo(campo: CampoCatalogo): string {
  const labels: Record<CampoCatalogo, string> = {
    foto: "foto",
    descricao: "descrição",
    duracao: "duração",
    categoria: "categoria",
  };
  return labels[campo];
}

function calcularMelhorRetornoInteligente(
  agregado: Map<string, AgregadoServico>,
): MelhorRetornoInsight | null {
  const minAtend = CFG.minAtendimentosServico;
  let melhor: MelhorRetornoInsight | null = null;

  for (const stats of agregado.values()) {
    if (stats.agendamentos < minAtend) continue;
    if (stats.minutosOcupados <= 0) continue;

    const retornoPorMinuto = stats.receita / stats.minutosOcupados;
    if (!melhor || retornoPorMinuto > melhor.retornoPorMinuto) {
      melhor = {
        servicoId: stats.id,
        servicoNome: stats.nome,
        retornoPorMinuto,
        receitaTotal: stats.receita,
        agendamentos: stats.agendamentos,
        minutosOcupados: stats.minutosOcupados,
      };
    }
  }

  return melhor;
}

function calcularMelhorRetornoDeterministico(
  catalogo: ServicoCatalogo[],
): PlataformaInsightSlot<MelhorRetornoInsight> {
  const ativos = catalogo.filter(
    (s) => s.ativo && s.preco > 0 && s.duracaoMinutos > 0,
  );

  if (ativos.length === 0) {
    return {
      modo: "deterministico",
      pronto: true,
      dados: null,
      titulo: "Cadastre preço e duração",
      metrica: "—",
      explicacao:
        "O retorno por hora usa preço ÷ duração cadastrada — complete esses campos nos serviços ativos.",
      acaoSugerida: "Cadastrar serviço",
    };
  }

  const ranking = [...ativos]
    .map((s) => ({
      servico: s,
      retornoPorMinuto: s.preco / s.duracaoMinutos,
    }))
    .sort((a, b) => b.retornoPorMinuto - a.retornoPorMinuto);

  const melhor = ranking[0];
  const retornoPorHora = melhor.retornoPorMinuto * 60;

  return {
    modo: "deterministico",
    pronto: true,
    dados: {
      servicoId: melhor.servico.id,
      servicoNome: melhor.servico.nome,
      retornoPorMinuto: melhor.retornoPorMinuto,
      receitaTotal: melhor.servico.preco,
      agendamentos: 0,
      minutosOcupados: melhor.servico.duracaoMinutos,
    },
    titulo: `${melhor.servico.nome} lidera no catálogo`,
    metrica: `${formatarMoeda(retornoPorHora)}/h`,
    explicacao: `${formatarMoeda(melhor.servico.preco)} ÷ ${melhor.servico.duracaoMinutos} min · ranking de ${ativos.length} serviço${ativos.length === 1 ? "" : "s"} ativo${ativos.length === 1 ? "" : "s"}.`,
    acaoSugerida: "Revisar preço e duração",
  };
}

function resolverMelhorRetorno(
  agregado: Map<string, AgregadoServico>,
  catalogo: ServicoCatalogo[],
): PlataformaInsightSlot<MelhorRetornoInsight> {
  const inteligente = calcularMelhorRetornoInteligente(agregado);
  if (inteligente) {
    return {
      modo: "inteligente",
      pronto: true,
      dados: inteligente,
      titulo: `${inteligente.servicoNome} lidera em eficiência`,
      metrica: `${formatarMoeda(inteligente.retornoPorMinuto * 60)}/h`,
      explicacao: `${formatarMoeda(inteligente.receitaTotal)} em ${inteligente.agendamentos} atendimentos, ${inteligente.minutosOcupados} min de cadeira ocupada.`,
      acaoSugerida: "Ver desempenho do serviço",
    };
  }

  return calcularMelhorRetornoDeterministico(catalogo);
}

function calcularOportunidadeReajusteInteligente(
  agregado: Map<string, AgregadoServico>,
  catalogo: ServicoCatalogo[],
): OportunidadeReajusteInsight | null {
  const minAtend = CFG.minAtendimentosServico;
  const mediasPorCategoria = new Map<string, { soma: number; total: number }>();

  for (const servico of catalogo.filter((s) => s.ativo)) {
    const categoria = normalizarCategoria(servico.categoria);
    const atual = mediasPorCategoria.get(categoria) ?? { soma: 0, total: 0 };
    atual.soma += servico.preco;
    atual.total += 1;
    mediasPorCategoria.set(categoria, atual);
  }

  const totalAgendamentos = [...agregado.values()].reduce(
    (acc, item) => acc + item.agendamentos,
    0,
  );

  let melhor: OportunidadeReajusteInsight | null = null;

  for (const stats of agregado.values()) {
    if (stats.agendamentos < minAtend) continue;

    const categoria = normalizarCategoria(stats.categoria);
    const mediaCat = mediasPorCategoria.get(categoria);
    if (!mediaCat || mediaCat.total < CFG.minServicosPorCategoria) continue;

    const mediaCategoria = mediaCat.soma / mediaCat.total;
    if (stats.preco >= mediaCategoria * CFG.toleranciaPrecoVsMediaCategoria) continue;

    const gapPercentual = ((mediaCategoria - stats.preco) / mediaCategoria) * 100;
    const taxaOcupacao =
      totalAgendamentos > 0 ? (stats.agendamentos / totalAgendamentos) * 100 : 0;

    if (taxaOcupacao < CFG.minTaxaOcupacaoReajuste) continue;

    const score = gapPercentual * Math.log1p(stats.agendamentos);
    const melhorScore = melhor
      ? melhor.gapPercentual * Math.log1p(melhor.agendamentos)
      : 0;

    if (!melhor || score > melhorScore) {
      melhor = {
        servicoId: stats.id,
        servicoNome: stats.nome,
        categoria,
        precoAtual: stats.preco,
        mediaCategoria,
        gapPercentual,
        taxaOcupacao,
        agendamentos: stats.agendamentos,
      };
    }
  }

  return melhor;
}

function calcularOportunidadeReajusteDeterministico(
  catalogo: ServicoCatalogo[],
): PlataformaInsightSlot<OportunidadeReajusteInsight> {
  const ativos = catalogo.filter((s) => s.ativo);
  const mediasPorCategoria = new Map<string, { soma: number; total: number; servicos: ServicoCatalogo[] }>();

  for (const servico of ativos) {
    const categoria = normalizarCategoria(servico.categoria);
    const atual = mediasPorCategoria.get(categoria) ?? { soma: 0, total: 0, servicos: [] };
    atual.soma += servico.preco;
    atual.total += 1;
    atual.servicos.push(servico);
    mediasPorCategoria.set(categoria, atual);
  }

  let melhor: OportunidadeReajusteInsight | null = null;

  for (const [categoria, mediaCat] of mediasPorCategoria) {
    if (mediaCat.total < CFG.minServicosPorCategoria) continue;

    const mediaCategoria = mediaCat.soma / mediaCat.total;

    for (const servico of mediaCat.servicos) {
      if (servico.preco >= mediaCategoria * CFG.toleranciaPrecoVsMediaCategoria) continue;

      const gapPercentual = ((mediaCategoria - servico.preco) / mediaCategoria) * 100;
      const score = gapPercentual;

      if (!melhor || score > melhor.gapPercentual) {
        melhor = {
          servicoId: servico.id,
          servicoNome: servico.nome,
          categoria,
          precoAtual: servico.preco,
          mediaCategoria,
          gapPercentual,
          taxaOcupacao: 0,
          agendamentos: 0,
        };
      }
    }
  }

  if (!melhor) {
    const categoriasComparaveis = [...mediasPorCategoria.entries()].filter(
      ([, cat]) => cat.total >= CFG.minServicosPorCategoria,
    );

    if (categoriasComparaveis.length === 0) {
      return {
        modo: "deterministico",
        pronto: true,
        dados: null,
        titulo: "Cadastre mais serviços",
        metrica: "—",
        explicacao: `Reajuste por categoria exige ${CFG.minServicosPorCategoria}+ serviços na mesma categoria para comparar preços.`,
        acaoSugerida: "Cadastrar serviço",
      };
    }

    const [categoria, cat] = categoriasComparaveis[0];
    const mediaCategoria = cat.soma / cat.total;
    const maisBarato = [...cat.servicos].sort((a, b) => a.preco - b.preco)[0];

    return {
      modo: "deterministico",
      pronto: true,
      dados: {
        servicoId: maisBarato.id,
        servicoNome: maisBarato.nome,
        categoria,
        precoAtual: maisBarato.preco,
        mediaCategoria,
        gapPercentual: 0,
        taxaOcupacao: 0,
        agendamentos: 0,
      },
      titulo: `${categoria} com preços alinhados`,
      metrica: formatarMoeda(mediaCategoria),
      explicacao: `${cat.total} serviços na categoria · média ${formatarMoeda(mediaCategoria)} · nenhum abaixo da tolerância de reajuste.`,
      acaoSugerida: "Revisar tabela de preços",
    };
  }

  const totalNaCategoria = mediasPorCategoria.get(melhor.categoria)?.total ?? 0;

  return {
    modo: "deterministico",
    pronto: true,
    dados: melhor,
    titulo: `${melhor.servicoNome} abaixo da média`,
    metrica: `−${melhor.gapPercentual.toFixed(0)}%`,
    explicacao: `Média ${melhor.categoria}: ${formatarMoeda(melhor.mediaCategoria)} · ${totalNaCategoria} serviço${totalNaCategoria === 1 ? "" : "s"} na categoria.`,
    acaoSugerida: "Ajustar preço do serviço",
  };
}

function resolverOportunidadeReajuste(
  agregado: Map<string, AgregadoServico>,
  catalogo: ServicoCatalogo[],
): PlataformaInsightSlot<OportunidadeReajusteInsight> {
  const inteligente = calcularOportunidadeReajusteInteligente(agregado, catalogo);
  if (inteligente) {
    return {
      modo: "inteligente",
      pronto: true,
      dados: inteligente,
      titulo: `${inteligente.servicoNome} abaixo da média`,
      metrica: `−${inteligente.gapPercentual.toFixed(0)}%`,
      explicacao: `${inteligente.agendamentos} atendimentos (${inteligente.taxaOcupacao.toFixed(0)}% da demanda) · média ${inteligente.categoria}: ${formatarMoeda(inteligente.mediaCategoria)}.`,
      acaoSugerida: "Ajustar preço do serviço",
    };
  }

  return calcularOportunidadeReajusteDeterministico(catalogo);
}

function calcularDeclinioInteligente(
  atual: Map<string, AgregadoServico>,
  anterior: Map<string, AgregadoServico>,
  melhorRetornoPorMinuto: number,
): ServicoDeclinioInsight | null {
  const minPeriodo = CFG.minAtendimentosPeriodoDeclinio;
  const minQueda = CFG.minQuedaPercentualDeclinio;
  let pior: ServicoDeclinioInsight | null = null;

  for (const [id, statsAnterior] of anterior) {
    if (statsAnterior.agendamentos < minPeriodo) continue;

    const statsAtual = atual.get(id);
    const agendamentosAtual = statsAtual?.agendamentos ?? 0;
    if (agendamentosAtual >= statsAnterior.agendamentos) continue;

    const quedaPercentual =
      ((statsAnterior.agendamentos - agendamentosAtual) / statsAnterior.agendamentos) * 100;

    if (quedaPercentual < minQueda) continue;

    const perdas = statsAnterior.agendamentos - agendamentosAtual;
    const duracao =
      statsAtual?.duracaoMinutos ?? statsAnterior.duracaoMinutos;
    const custoOportunidade = perdas * duracao * melhorRetornoPorMinuto;

    const score = quedaPercentual * perdas;
    const piorScore = pior
      ? pior.quedaPercentual * (pior.agendamentosAnterior - pior.agendamentosAtual)
      : 0;

    if (!pior || score > piorScore) {
      pior = {
        servicoId: id,
        servicoNome: statsAnterior.nome,
        quedaPercentual,
        agendamentosAtual,
        agendamentosAnterior: statsAnterior.agendamentos,
        custoOportunidade,
      };
    }
  }

  return pior;
}

function calcularCatalogoDeterministico(
  catalogo: ServicoCatalogo[],
): PlataformaInsightSlot<CatalogoIncompletoInsight> {
  const ativos = catalogo.filter((s) => s.ativo);
  const incompletos = ativos
    .map((servico) => ({
      servico,
      campos: camposFaltandoNoServico(servico),
    }))
    .filter((item) => item.campos.length > 0)
    .sort((a, b) => b.campos.length - a.campos.length);

  if (incompletos.length === 0) {
    return {
      modo: "deterministico",
      pronto: true,
      dados: null,
      titulo: "Catálogo completo",
      metrica: `${ativos.length} serviço${ativos.length === 1 ? "" : "s"}`,
      explicacao:
        "Todos os serviços ativos têm foto, descrição, duração e categoria cadastrados.",
      acaoSugerida: "Ver catálogo de serviços",
    };
  }

  const alvo = incompletos[0];
  const camposLabel = alvo.campos.map(labelCampoCatalogo).join(", ");

  return {
    modo: "deterministico",
    pronto: true,
    dados: {
      servicoId: alvo.servico.id,
      servicoNome: alvo.servico.nome,
      camposFaltando: alvo.campos,
      totalIncompletos: incompletos.length,
    },
    titulo: `${alvo.servico.nome} incompleto`,
    metrica: `${alvo.campos.length} campo${alvo.campos.length === 1 ? "" : "s"}`,
    explicacao: `Falta: ${camposLabel} · ${incompletos.length} serviço${incompletos.length === 1 ? "" : "s"} com pendências no catálogo.`,
    acaoSugerida: "Completar cadastro do serviço",
  };
}

function resolverCatalogoOuDeclinio(
  atual: Map<string, AgregadoServico>,
  anterior: Map<string, AgregadoServico>,
  melhorRetornoPorMinuto: number,
  catalogo: ServicoCatalogo[],
): PlataformaInsightSlot<CatalogoIncompletoInsight | ServicoDeclinioInsight> {
  const declinio = calcularDeclinioInteligente(atual, anterior, melhorRetornoPorMinuto);
  if (declinio) {
    return {
      modo: "inteligente",
      pronto: true,
      dados: declinio,
      titulo: `${declinio.servicoNome} perdeu tração`,
      metrica: `−${declinio.quedaPercentual.toFixed(0)}%`,
      explicacao: `${declinio.agendamentosAnterior} → ${declinio.agendamentosAtual} agendamentos entre os dois períodos de ${CFG.periodoDias} dias.`,
      acaoSugerida: "Investigar queda no catálogo",
    };
  }

  return calcularCatalogoDeterministico(catalogo);
}

function comboFormalExiste(
  servicoA: string,
  servicoB: string,
  combos: ServicoCatalogo[],
): boolean {
  const a = servicoA.toLowerCase();
  const b = servicoB.toLowerCase();

  return combos.some((combo) => {
    const nome = combo.nome.toLowerCase();
    return nome.includes(a) && nome.includes(b);
  });
}

function parElegivelCombo(
  catA: ServicoCatalogo,
  catB: ServicoCatalogo,
  combosFormais: ServicoCatalogo[],
): boolean {
  if (
    comboFormalExiste(catA.nome, catB.nome, combosFormais) ||
    normalizarCategoria(catA.categoria).toLowerCase() === "combo" ||
    normalizarCategoria(catB.categoria).toLowerCase() === "combo"
  ) {
    return false;
  }
  return true;
}

function calcularComboInteligente(
  agendamentos: AgendamentoInsight[],
  catalogo: ServicoCatalogo[],
  inicio: Date,
  fim: Date,
): ComboSugeridoInsight | null {
  const minClientes = CFG.minClientesCombo;
  const catalogoMap = new Map(catalogo.map((s) => [s.id, s]));
  const combosFormais = catalogo.filter(
    (s) => s.ativo && normalizarCategoria(s.categoria).toLowerCase() === "combo",
  );

  const pares = new Map<
    string,
    {
      aId: string;
      aNome: string;
      bId: string;
      bNome: string;
      clientes: Set<string>;
      receitaSoma: number;
      eventos: number;
    }
  >();

  const chavePar = (idA: string, idB: string) =>
    idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;

  const registrarPar = (
    idA: string,
    idB: string,
    clienteId: string,
    receita: number,
  ) => {
    const catA = catalogoMap.get(idA);
    const catB = catalogoMap.get(idB);
    if (!catA || !catB) return;
    if (!parElegivelCombo(catA, catB, combosFormais)) return;

    const chave = chavePar(idA, idB);
    const existente = pares.get(chave) ?? {
      aId: idA < idB ? idA : idB,
      aNome: idA < idB ? catA.nome : catB.nome,
      bId: idA < idB ? idB : idA,
      bNome: idA < idB ? catB.nome : catA.nome,
      clientes: new Set<string>(),
      receitaSoma: 0,
      eventos: 0,
    };
    existente.clientes.add(clienteId);
    existente.receitaSoma += receita;
    existente.eventos += 1;
    pares.set(chave, existente);
  };

  for (const agendamento of agendamentos) {
    if (agendamento.status !== "COMPARECEU") continue;
    if (agendamento.dataHoraInicio < inicio || agendamento.dataHoraInicio > fim) continue;

    const servicos = servicosNoCatalogo(agendamento, catalogoMap);
    const idsUnicos = [...new Set(servicos.map((s) => s.id))];

    if (idsUnicos.length >= 2) {
      for (let i = 0; i < idsUnicos.length; i++) {
        for (let j = i + 1; j < idsUnicos.length; j++) {
          const sa = servicos.find((s) => s.id === idsUnicos[i])!;
          const sb = servicos.find((s) => s.id === idsUnicos[j])!;
          registrarPar(
            sa.id,
            sb.id,
            agendamento.clienteId,
            sa.valor + sb.valor,
          );
        }
      }
    }
  }

  const porCliente = new Map<string, { servicoId: string; data: Date; valor: number }[]>();
  for (const agendamento of agendamentos) {
    if (agendamento.status !== "COMPARECEU") continue;
    if (agendamento.dataHoraInicio < inicio || agendamento.dataHoraInicio > fim) continue;

    const servicos = servicosNoCatalogo(agendamento, catalogoMap);
    const lista = porCliente.get(agendamento.clienteId) ?? [];
    for (const servico of servicos) {
      lista.push({
        servicoId: servico.id,
        data: agendamento.dataHoraInicio,
        valor: servico.valor,
      });
    }
    porCliente.set(agendamento.clienteId, lista);
  }

  for (const [clienteId, visitas] of porCliente) {
    visitas.sort((a, b) => a.data.getTime() - b.data.getTime());
    for (let i = 0; i < visitas.length; i++) {
      for (let j = i + 1; j < visitas.length; j++) {
        const diffMs = visitas[j].data.getTime() - visitas[i].data.getTime();
        const diffDias = diffMs / (1000 * 60 * 60 * 24);
        if (diffDias > CFG.janelaComboDias) break;
        if (visitas[i].servicoId === visitas[j].servicoId) continue;

        registrarPar(
          visitas[i].servicoId,
          visitas[j].servicoId,
          clienteId,
          visitas[i].valor + visitas[j].valor,
        );
      }
    }
  }

  const ranking = [...pares.values()]
    .filter((par) => par.clientes.size >= minClientes)
    .sort((a, b) => b.clientes.size - a.clientes.size);

  const top = ranking[0];
  if (!top) return null;

  const clientesUnicos = top.clientes.size;
  const ticketMedioEstimado = top.eventos > 0 ? top.receitaSoma / top.eventos : 0;

  return {
    servicoAId: top.aId,
    servicoANome: top.aNome,
    servicoBId: top.bId,
    servicoBNome: top.bNome,
    clientesUnicos,
    ticketMedioEstimado,
    descontoSugeridoPercentual: CFG.descontoComboPercentual,
  };
}

function calcularComboDeterministico(
  catalogo: ServicoCatalogo[],
): PlataformaInsightSlot<ComboCategoriaInsight> {
  const ativos = catalogo.filter((s) => s.ativo);
  const combosFormais = ativos.filter(
    (s) => normalizarCategoria(s.categoria).toLowerCase() === "combo",
  );

  const porCategoria = new Map<string, ServicoCatalogo[]>();
  for (const servico of ativos) {
    const categoria = normalizarCategoria(servico.categoria);
    if (categoria.toLowerCase() === "combo") continue;
    const lista = porCategoria.get(categoria) ?? [];
    lista.push(servico);
    porCategoria.set(categoria, lista);
  }

  const categorias = [...porCategoria.keys()].sort();

  if (categorias.length < 2) {
    return {
      modo: "deterministico",
      pronto: true,
      dados: null,
      titulo: "Diversifique categorias",
      metrica: `${categorias.length} categoria`,
      explicacao:
        "Combos cruzam categorias distintas — cadastre serviços em pelo menos duas categorias para sugerir pacotes.",
      acaoSugerida: "Cadastrar serviço",
    };
  }

  let melhorPar: ComboCategoriaInsight | null = null;
  let melhorScore = 0;

  for (let i = 0; i < categorias.length; i++) {
    for (let j = i + 1; j < categorias.length; j++) {
      const catA = categorias[i];
      const catB = categorias[j];
      const servicoA = porCategoria.get(catA)![0];
      const servicoB = porCategoria.get(catB)![0];

      if (!parElegivelCombo(servicoA, servicoB, combosFormais)) continue;

      const score =
        (porCategoria.get(catA)?.length ?? 0) + (porCategoria.get(catB)?.length ?? 0);
      if (!melhorPar || score > melhorScore) {
        melhorScore = score;
        melhorPar = {
          categoriaA: catA,
          categoriaB: catB,
          servicoAId: servicoA.id,
          servicoANome: servicoA.nome,
          servicoBId: servicoB.id,
          servicoBNome: servicoB.nome,
        };
      }
    }
  }

  if (!melhorPar) {
    return {
      modo: "deterministico",
      pronto: true,
      dados: null,
      titulo: "Combos já formalizados",
      metrica: `${combosFormais.length} combo${combosFormais.length === 1 ? "" : "s"}`,
      explicacao:
        "Todas as combinações de categorias já possuem combo formal no catálogo.",
      acaoSugerida: "Ver combos cadastrados",
    };
  }

  const precoSugerido =
    (porCategoria.get(melhorPar.categoriaA)![0].preco +
      porCategoria.get(melhorPar.categoriaB)![0].preco) *
    (1 - CFG.descontoComboPercentual / 100);

  return {
    modo: "deterministico",
    pronto: true,
    dados: melhorPar,
    titulo: `${melhorPar.categoriaA} + ${melhorPar.categoriaB}`,
    metrica: formatarMoeda(precoSugerido),
    explicacao: `${melhorPar.servicoANome} e ${melhorPar.servicoBNome} · categorias sem combo formal entre si · sugestão com ${CFG.descontoComboPercentual}% off.`,
    acaoSugerida: "Criar combo formal",
  };
}

function resolverComboSugerido(
  agendamentos: AgendamentoInsight[],
  catalogo: ServicoCatalogo[],
  inicio: Date,
  fim: Date,
): PlataformaInsightSlot<ComboSugeridoInsight | ComboCategoriaInsight> {
  const inteligente = calcularComboInteligente(agendamentos, catalogo, inicio, fim);
  if (inteligente) {
    const descontoSugeridoPercentual = inteligente.descontoSugeridoPercentual;
    const ticketPacote =
      inteligente.ticketMedioEstimado * (1 - descontoSugeridoPercentual / 100);

    return {
      modo: "inteligente",
      pronto: true,
      dados: inteligente,
      titulo: `${inteligente.servicoANome} + ${inteligente.servicoBNome}`,
      metrica: formatarMoeda(ticketPacote),
      explicacao: `${inteligente.clientesUnicos} clientes combinaram · pacote sugerido com ${descontoSugeridoPercentual}% off sobre ticket médio de ${formatarMoeda(inteligente.ticketMedioEstimado)}.`,
      acaoSugerida: "Criar combo formal",
    };
  }

  return calcularComboDeterministico(catalogo);
}

export async function getServicosInsights(accountId: string): Promise<PlataformaInsightsData> {
  const { scopeId, scopeType } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const legacyScopeWhere = buildScopeWhereWithLegacy(accountId, scopeId, scopeType);

  const agora = new Date();
  const inicioHistorico = subtrairDias(agora, CFG.historicoMeses * 30);
  const inicioAtual = subtrairDias(agora, CFG.periodoDias);
  const inicioAnterior = subtrairDias(inicioAtual, CFG.periodoDias);

  const [servicosDb, agendamentos] = await Promise.all([
    prisma.servico.findMany({
      where: scopeWhere,
      select: {
        id: true,
        nome: true,
        categoria: true,
        descricao: true,
        imagemUrl: true,
        preco: true,
        duracaoMinutos: true,
        ativo: true,
      },
    }),
    prisma.agendamento.findMany({
      where: {
        ...legacyScopeWhere,
        dataHoraInicio: { gte: inicioHistorico, lte: agora },
        status: "COMPARECEU",
      },
      select: {
        id: true,
        clienteId: true,
        dataHoraInicio: true,
        status: true,
        precoCobrado: true,
        servicoId: true,
        servico: {
          select: {
            id: true,
            nome: true,
            duracaoMinutos: true,
            preco: true,
          },
        },
        itens: {
          select: {
            servicoId: true,
            duracaoMinutos: true,
            valor: true,
            cobertoPlano: true,
            servico: {
              select: {
                id: true,
                nome: true,
                duracaoMinutos: true,
                preco: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const catalogo: ServicoCatalogo[] = servicosDb.map((s) => ({
    id: s.id,
    nome: s.nome,
    categoria: s.categoria,
    descricao: s.descricao,
    imagemUrl: s.imagemUrl,
    preco: Number(s.preco),
    duracaoMinutos: s.duracaoMinutos,
    ativo: s.ativo,
  }));

  const catalogoMap = new Map(catalogo.map((s) => [s.id, s]));
  const agendamentosTyped = agendamentos as AgendamentoInsight[];

  const agregadoAtual = agregarPeriodo(agendamentosTyped, inicioAtual, agora, catalogoMap);
  const agregadoAnterior = agregarPeriodo(
    agendamentosTyped,
    inicioAnterior,
    inicioAtual,
    catalogoMap,
  );

  const melhorRetorno = resolverMelhorRetorno(agregadoAtual, catalogo);
  const oportunidadeReajuste = resolverOportunidadeReajuste(agregadoAtual, catalogo);

  const melhorRetornoPorMinuto =
    melhorRetorno.modo === "inteligente" && melhorRetorno.dados
      ? melhorRetorno.dados.retornoPorMinuto
      : melhorRetorno.dados
        ? melhorRetorno.dados.retornoPorMinuto
        : 0;

  const servicoCatalogo = resolverCatalogoOuDeclinio(
    agregadoAtual,
    agregadoAnterior,
    melhorRetornoPorMinuto,
    catalogo,
  );
  const comboSugerido = resolverComboSugerido(
    agendamentosTyped,
    catalogo,
    inicioAtual,
    agora,
  );

  const totalAgendamentosHistorico = agendamentos.length;
  const temDadosSuficientes = totalAgendamentosHistorico >= CFG.minAgendamentosHistorico;

  const algumInteligente = [
    melhorRetorno,
    oportunidadeReajuste,
    servicoCatalogo,
    comboSugerido,
  ].some((slot) => slot.modo === "inteligente");

  return {
    periodoLabel: algumInteligente
      ? `Últimos ${CFG.periodoDias} dias`
      : "Baseado no catálogo",
    melhorRetorno,
    oportunidadeReajuste,
    servicoCatalogo,
    comboSugerido,
    temDadosSuficientes,
  };
}
