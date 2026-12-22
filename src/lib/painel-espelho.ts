import { plural } from "@/lib/plural";
import "server-only";

import {
  combineDateAndTimeBR,
  endOfDayBR,
  formatarHora,
  getDaysInMonth,
  getDiaSemanaFromDateKey,
  parseDateKey,
  pad2,
  startOfDayBR,
  toDateKey,
  toDateKeyBR,
} from "@/lib/agenda-date";
import { idsClientesNaoVoltaram } from "@/lib/clientes-nao-voltaram";
import { getServicosDoAgendamento } from "@/lib/agendamento-servicos";
import { calcularValorComissao } from "@/lib/comissao-profissional";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { dateToTimeString } from "@/lib/validations/profissional";

/**
 * O Espelho do painel: métricas que o dono não consegue calcular de cabeça,
 * todas derivadas dos atendimentos reais (sem estimativa inventada). Cada
 * métrica devolve `null` quando ainda não há dado suficiente — a UI mostra
 * o que precisa acontecer pra ela aparecer, nunca um R$ 0,00.
 *
 * "Líquido" aqui = valor cobrado no atendimento menos a comissão do
 * profissional (snapshot gravado; na falta dele, o percentual do cadastro).
 */

// ─── Tipos (serializáveis — vão pro client) ─────────────────────────────

export type EspelhoDiaSemana = {
  /** 0 = domingo … 6 = sábado */
  dia: number;
  curto: string;
  /** Líquido médio por ocorrência do dia na janela. */
  mediaLiquida: number;
  atendimentos: number;
};

export type EspelhoMelhorDia = {
  dias: EspelhoDiaSemana[];
  melhor: EspelhoDiaSemana;
  pior: EspelhoDiaSemana | null;
  semanas: number;
};

export type EspelhoServicoMinuto = {
  id: string;
  nome: string;
  porMinuto: number;
  preco: number;
  duracaoMinutos: number;
  /** Vezes que foi feito nos últimos 90 dias. */
  vezes90d: number;
  /** Fatia dos atendimentos de 90 dias (0–1). */
  fatia90d: number;
};

export type EspelhoRentabilidade = {
  ranking: EspelhoServicoMinuto[];
  /** Serviço mais feito, se não for o mais rentável — o contraste é o insight. */
  maisFeito: EspelhoServicoMinuto | null;
};

export type EspelhoNaoVoltaram = {
  total: number;
  ticketMedio: number;
  potencial: number;
};

export type EspelhoGanhoHora = {
  valorHora: number;
  horas: number;
  atendimentos: number;
  liquido: number;
  valorHoraMesAnterior: number | null;
};

export type EspelhoProfissional = {
  id: string;
  nome: string;
  receita: number;
  fatia: number;
  atendimentos: number;
};

export type EspelhoEquipe = {
  ranking: EspelhoProfissional[];
  /** Nome de quem concentra > 50% da receita (com 2+ profissionais). */
  concentracao: EspelhoProfissional | null;
};

export type EspelhoPrevisao = {
  realizado: number;
  projecao: number;
  /** Receita média por dia já fechado do mês. */
  mediaDia: number;
  diasRestantes: number;
  mesAnterior: number | null;
  nomeMes: string;
  nomeMesAnterior: string;
};

export type EspelhoAlertaTipo =
  | "cliente-sumido"
  | "horario-vago"
  | "servico-queda"
  | "pico";

export type EspelhoAlerta = {
  tipo: EspelhoAlertaTipo;
  titulo: string;
  descricao: string;
  /** Subpath do painel (resolvido no componente). */
  href: string;
  cta: string;
};

export type PainelEspelhoData = {
  melhorDia: EspelhoMelhorDia | null;
  rentabilidade: EspelhoRentabilidade | null;
  naoVoltaram: EspelhoNaoVoltaram | null;
  ganhoHora: EspelhoGanhoHora | null;
  equipe: EspelhoEquipe | null;
  previsao: EspelhoPrevisao | null;
  alertas: EspelhoAlerta[];
  /** Há atendimentos concluídos nos últimos 90 dias? */
  temHistorico: boolean;
  temServicos: boolean;
  temServicosComDuracao: boolean;
  temHorario: boolean;
  profissionaisAtivos: number;
  calculadoEm: string;
};

// ─── Constantes ─────────────────────────────────────────────────────────

const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIAS_LONGOS = [
  "domingo",
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
];
const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

const JANELA_DIAS_SEMANA = 28;
const MIN_ATENDIMENTOS_DIA_SEMANA = 8;
const MIN_ATENDIMENTOS_GANHO_HORA = 5;
const DIA_MINIMO_PREVISAO = 4;
const VAGO_MINIMO_MINUTOS = 60;

// ─── Helpers de data (fuso de Brasília) ─────────────────────────────────

function addDaysKey(dateKey: string, delta: number) {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

function diaDaSemanaBR(date: Date) {
  return parseDateKey(toDateKeyBR(date)).getDay();
}

function diasEntre(a: Date, b: Date) {
  return Math.floor((b.getTime() - a.getTime()) / 86_400_000);
}

function formatarHoraCurta(date: Date) {
  const hora = formatarHora(date);
  return hora.endsWith(":00") ? `${Number(hora.slice(0, 2))}h` : hora;
}

function formatarDiaMes(date: Date) {
  const [, m, d] = toDateKeyBR(date).split("-");
  return `${d}/${MESES[Number(m) - 1].slice(0, 3)}`;
}

function moeda(valor: number) {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: valor >= 1000 ? 0 : 2,
  });
}

function formatarDuracao(minutos: number) {
  const m = Math.round(minutos);
  if (m < 90) return `${m} minutos`;
  const h = Math.floor(m / 60);
  const resto = m % 60;
  return resto >= 15 ? `${h}h${pad2(resto)}` : `${h} horas`;
}

function nomeDiaPassado(dia: number) {
  const nome = DIAS_LONGOS[dia];
  const capital = nome.charAt(0).toUpperCase() + nome.slice(1);
  return dia === 0 || dia === 6 ? `${capital} passado` : `${capital} passada`;
}

/** Palavras do nicho usadas nos textos (tutor/tutores no petshop etc.). */
export type VocabEspelho = { cliente: string; clientes: string };

// ─── Atendimento normalizado ────────────────────────────────────────────

type AtendimentoBase = {
  id: string;
  clienteId: string;
  profissionalId: string;
  profissionalNome: string;
  inicio: Date;
  cobrado: number;
  liquido: number;
  minutos: number;
  servicos: Array<{ id: string; nome: string }>;
};

async function carregarAtendimentos(
  scope: ReturnType<typeof buildScopeWhereWithLegacy>,
  desde: Date,
  ate: Date,
): Promise<AtendimentoBase[]> {
  const rows = await prisma.agendamento.findMany({
    where: {
      ...scope,
      status: "COMPARECEU",
      dataHoraInicio: { gte: desde, lte: ate },
    },
    select: {
      id: true,
      clienteId: true,
      profissionalId: true,
      dataHoraInicio: true,
      dataHoraFim: true,
      duracaoTotalMinutos: true,
      precoCobrado: true,
      comissaoValor: true,
      percentualComissaoAplicado: true,
      servicoId: true,
      profissional: {
        select: { nome: true, percentualComissao: true },
      },
      servico: {
        select: { id: true, nome: true, duracaoMinutos: true, preco: true },
      },
      itens: {
        select: {
          servicoId: true,
          duracaoMinutos: true,
          valor: true,
          cobertoPlano: true,
          servico: { select: { nome: true } },
        },
      },
    },
  });

  return rows.map((row) => {
    const cobrado = Number(row.precoCobrado);
    const percentual =
      row.percentualComissaoAplicado != null
        ? Number(row.percentualComissaoAplicado)
        : row.profissional.percentualComissao != null
          ? Number(row.profissional.percentualComissao)
          : null;
    const comissao =
      row.comissaoValor != null
        ? Number(row.comissaoValor)
        : calcularValorComissao(cobrado, percentual);
    const minutos =
      row.duracaoTotalMinutos ??
      Math.max(
        0,
        Math.round(
          (row.dataHoraFim.getTime() - row.dataHoraInicio.getTime()) / 60_000,
        ),
      );

    return {
      id: row.id,
      clienteId: row.clienteId,
      profissionalId: row.profissionalId,
      profissionalNome: row.profissional.nome,
      inicio: row.dataHoraInicio,
      cobrado,
      liquido: cobrado - comissao,
      minutos,
      servicos: getServicosDoAgendamento(row).map((s) => ({
        id: s.id,
        nome: s.nome,
      })),
    };
  });
}

// ─── Métricas ───────────────────────────────────────────────────────────

function calcularMelhorDia(
  atendimentos: AtendimentoBase[],
  hojeKey: string,
): EspelhoMelhorDia | null {
  const fimKey = addDaysKey(hojeKey, -1);
  const inicioJanelaKey = addDaysKey(hojeKey, -JANELA_DIAS_SEMANA);
  const inicioJanela = startOfDayBR(inicioJanelaKey);
  const fimJanela = endOfDayBR(fimKey);

  const naJanela = atendimentos.filter(
    (a) => a.inicio >= inicioJanela && a.inicio <= fimJanela,
  );
  if (naJanela.length < MIN_ATENDIMENTOS_DIA_SEMANA) return null;

  // Negócio novo: a janela começa no primeiro atendimento, senão a média
  // de cada dia seria diluída por semanas em que ele nem existia.
  const primeiro = naJanela.reduce(
    (min, a) => (a.inicio < min ? a.inicio : min),
    naJanela[0].inicio,
  );
  let cursor = toDateKeyBR(primeiro);
  if (cursor < inicioJanelaKey) cursor = inicioJanelaKey;

  const ocorrencias = Array(7).fill(0) as number[];
  let totalDias = 0;
  while (cursor <= fimKey) {
    ocorrencias[parseDateKey(cursor).getDay()] += 1;
    totalDias += 1;
    cursor = addDaysKey(cursor, 1);
  }
  if (totalDias < 7) return null;

  const soma = Array(7).fill(0) as number[];
  const qtd = Array(7).fill(0) as number[];
  for (const a of naJanela) {
    const d = diaDaSemanaBR(a.inicio);
    soma[d] += a.liquido;
    qtd[d] += 1;
  }

  // Segunda a sábado sempre; domingo só se o negócio abre no domingo.
  const ordem = qtd[0] > 0 ? [1, 2, 3, 4, 5, 6, 0] : [1, 2, 3, 4, 5, 6];
  const dias: EspelhoDiaSemana[] = ordem.map((dia) => ({
    dia,
    curto: DIAS_CURTOS[dia],
    mediaLiquida: ocorrencias[dia] > 0 ? soma[dia] / ocorrencias[dia] : 0,
    atendimentos: qtd[dia],
  }));

  const abertos = dias.filter((d) => d.atendimentos > 0);
  if (abertos.length === 0) return null;
  const melhor = abertos.reduce((a, b) => (b.mediaLiquida > a.mediaLiquida ? b : a));
  const pior =
    abertos.length > 1
      ? abertos.reduce((a, b) => (b.mediaLiquida < a.mediaLiquida ? b : a))
      : null;

  return {
    dias,
    melhor,
    pior: pior && pior.dia !== melhor.dia ? pior : null,
    semanas: Math.max(1, Math.round(totalDias / 7)),
  };
}

function calcularRentabilidade(
  servicos: Array<{ id: string; nome: string; duracaoMinutos: number; preco: number }>,
  atendimentos90d: AtendimentoBase[],
): EspelhoRentabilidade | null {
  const validos = servicos.filter((s) => s.duracaoMinutos > 0 && s.preco > 0);
  if (validos.length === 0) return null;

  const vezes = new Map<string, number>();
  for (const a of atendimentos90d) {
    for (const s of a.servicos) {
      vezes.set(s.id, (vezes.get(s.id) ?? 0) + 1);
    }
  }
  const totalAtendimentos = atendimentos90d.length;

  const todos: EspelhoServicoMinuto[] = validos
    .map((s) => {
      const n = vezes.get(s.id) ?? 0;
      return {
        id: s.id,
        nome: s.nome,
        preco: s.preco,
        duracaoMinutos: s.duracaoMinutos,
        porMinuto: s.preco / s.duracaoMinutos,
        vezes90d: n,
        fatia90d: totalAtendimentos > 0 ? n / totalAtendimentos : 0,
      };
    })
    .sort((a, b) => b.porMinuto - a.porMinuto);

  const ranking = todos.slice(0, 3);
  const maisFeitoGeral = [...todos].sort((a, b) => b.vezes90d - a.vezes90d)[0];
  const maisFeito =
    maisFeitoGeral &&
    maisFeitoGeral.vezes90d > 0 &&
    maisFeitoGeral.id !== ranking[0].id
      ? maisFeitoGeral
      : null;

  return { ranking, maisFeito };
}

function somarGanhoHora(atendimentos: AtendimentoBase[]) {
  let liquido = 0;
  let minutos = 0;
  for (const a of atendimentos) {
    liquido += a.liquido;
    minutos += a.minutos;
  }
  return { liquido, horas: minutos / 60 };
}

function calcularGanhoHora(
  doMes: AtendimentoBase[],
  mesAnteriorAteMesmoDia: AtendimentoBase[],
): EspelhoGanhoHora | null {
  if (doMes.length < MIN_ATENDIMENTOS_GANHO_HORA) return null;
  const atual = somarGanhoHora(doMes);
  if (atual.horas <= 0) return null;

  const anterior = somarGanhoHora(mesAnteriorAteMesmoDia);
  return {
    valorHora: atual.liquido / atual.horas,
    horas: atual.horas,
    atendimentos: doMes.length,
    liquido: atual.liquido,
    valorHoraMesAnterior:
      mesAnteriorAteMesmoDia.length >= MIN_ATENDIMENTOS_GANHO_HORA &&
      anterior.horas > 0
        ? anterior.liquido / anterior.horas
        : null,
  };
}

function calcularEquipe(doMes: AtendimentoBase[]): EspelhoEquipe | null {
  if (doMes.length === 0) return null;
  const porProf = new Map<string, EspelhoProfissional>();
  let total = 0;
  for (const a of doMes) {
    const atual = porProf.get(a.profissionalId) ?? {
      id: a.profissionalId,
      nome: a.profissionalNome,
      receita: 0,
      fatia: 0,
      atendimentos: 0,
    };
    atual.receita += a.cobrado;
    atual.atendimentos += 1;
    porProf.set(a.profissionalId, atual);
    total += a.cobrado;
  }
  if (total <= 0) return null;

  const ranking = [...porProf.values()]
    .map((p) => ({ ...p, fatia: p.receita / total }))
    .sort((a, b) => b.receita - a.receita);

  return {
    ranking: ranking.slice(0, 5),
    concentracao:
      ranking.length >= 2 && ranking[0].fatia > 0.5 ? ranking[0] : null,
  };
}

async function receitaTotal(
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  inicio: Date,
  fim: Date,
) {
  const r = await prisma.movimentoFinanceiro.aggregate({
    where: { ...scopeWhere, tipo: "RECEITA", data: { gte: inicio, lte: fim } },
    _sum: { valor: true },
  });
  return Number(r._sum.valor ?? 0);
}

// ─── Alertas ────────────────────────────────────────────────────────────

async function alertaClienteSumido(
  scope: ReturnType<typeof buildScopeWhereWithLegacy>,
  agora: Date,
  vocab: VocabEspelho,
): Promise<EspelhoAlerta | null> {
  const historico = await prisma.agendamento.groupBy({
    by: ["clienteId"],
    where: { ...scope, status: "COMPARECEU" },
    _count: { id: true },
    _min: { dataHoraInicio: true },
    _max: { dataHoraInicio: true },
  });

  // Cliente fiel (3+ visitas) que passou do dobro do próprio ritmo — e pelo
  // menos 45 dias. Mais de 180 dias já não é "sumiu", é "foi embora".
  const candidatos = historico
    .map((h) => {
      const primeira = h._min.dataHoraInicio;
      const ultima = h._max.dataHoraInicio;
      if (!primeira || !ultima || h._count.id < 3) return null;
      const intervalo = diasEntre(primeira, ultima) / (h._count.id - 1);
      const semVir = diasEntre(ultima, agora);
      const limite = Math.max(45, Math.round(intervalo * 2));
      if (semVir < limite || semVir > 180) return null;
      return { clienteId: h.clienteId, visitas: h._count.id, semVir, ultima };
    })
    .filter((c): c is NonNullable<typeof c> => c != null)
    .sort((a, b) => b.visitas - a.visitas || a.semVir - b.semVir);

  if (candidatos.length === 0) return null;

  const futuros = await prisma.agendamento.findMany({
    where: {
      ...scope,
      clienteId: { in: candidatos.slice(0, 20).map((c) => c.clienteId) },
      dataHoraInicio: { gte: agora },
      status: { in: ["AGUARDANDO", "CONFIRMADO"] },
    },
    select: { clienteId: true },
  });
  const comFuturo = new Set(futuros.map((f) => f.clienteId));
  const escolhido = candidatos.find((c) => !comFuturo.has(c.clienteId));
  if (!escolhido) return null;

  const ultimo = await prisma.agendamento.findFirst({
    where: {
      ...scope,
      clienteId: escolhido.clienteId,
      status: "COMPARECEU",
    },
    orderBy: { dataHoraInicio: "desc" },
    select: {
      cliente: { select: { nome: true } },
      servico: { select: { id: true, nome: true } },
      itens: {
        select: {
          servicoId: true,
          duracaoMinutos: true,
          valor: true,
          cobertoPlano: true,
          servico: { select: { nome: true } },
        },
      },
    },
  });
  if (!ultimo) return null;

  const primeiroNome = ultimo.cliente.nome.trim().split(/\s+/)[0];
  const servicos = getServicosDoAgendamento(ultimo)
    .map((s) => s.nome.toLowerCase())
    .filter(Boolean);
  const outrosCandidatos = candidatos.length - 1;

  return {
    tipo: "cliente-sumido",
    titulo: `${primeiroNome} não vem há ${escolhido.semVir} ${plural(escolhido.semVir, "dia", "dias")}`,
    descricao: [
      `Veio ${escolhido.visitas} ${plural(escolhido.visitas, "vez", "vezes")}. Última visita: ${formatarDiaMes(escolhido.ultima)}`,
      servicos.length > 0 ? ` · ${servicos.join(" + ")}` : "",
      ".",
      outrosCandidatos > 0
        ? ` Outros ${outrosCandidatos} ${outrosCandidatos === 1 ? `${vocab.cliente} fiel está` : `${vocab.clientes} fiéis estão`} no mesmo padrão.`
        : "",
    ].join(""),
    href: "/clientes?aba=sumidos",
    cta: "Chamar de volta",
  };
}

async function alertaHorarioVagoAmanha(
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  scope: ReturnType<typeof buildScopeWhereWithLegacy>,
  hojeKey: string,
  vocab: VocabEspelho,
): Promise<EspelhoAlerta | null> {
  const amanhaKey = addDaysKey(hojeKey, 1);
  const diaSemana = getDiaSemanaFromDateKey(amanhaKey);
  const inicioDia = startOfDayBR(amanhaKey);
  const fimDia = endOfDayBR(amanhaKey);

  const [horarios, config, agendamentos, bloqueios] = await Promise.all([
    prisma.horarioFuncionamento.findMany({
      where: { ...scopeWhere, diaSemana },
      select: { horaInicio: true, horaFim: true },
    }),
    "unidadeId" in scopeWhere
      ? prisma.horarioConfig.findUnique({
          where: { unidadeId: scopeWhere.unidadeId },
          select: {
            horarioAlmocoAtivo: true,
            horarioAlmocoInicio: true,
            horarioAlmocoFim: true,
          },
        })
      : Promise.resolve(null),
    prisma.agendamento.findMany({
      where: {
        ...scope,
        dataHoraInicio: { lt: fimDia },
        dataHoraFim: { gt: inicioDia },
        status: { notIn: ["CANCELADO", "FALTOU"] },
      },
      select: { dataHoraInicio: true, dataHoraFim: true },
    }),
    prisma.bloqueioAgenda.findMany({
      where: {
        profissional: { ...scopeWhere, ativo: true },
        dataInicio: { lt: fimDia },
        dataFim: { gt: inicioDia },
      },
      select: { dataInicio: true, dataFim: true },
    }),
  ]);

  if (horarios.length === 0) return null;

  const ocupados = [
    ...agendamentos.map((a) => ({ inicio: a.dataHoraInicio, fim: a.dataHoraFim })),
    ...bloqueios.map((b) => ({ inicio: b.dataInicio, fim: b.dataFim })),
  ];
  if (
    config?.horarioAlmocoAtivo &&
    config.horarioAlmocoInicio &&
    config.horarioAlmocoFim
  ) {
    ocupados.push({
      inicio: combineDateAndTimeBR(amanhaKey, config.horarioAlmocoInicio),
      fim: combineDateAndTimeBR(amanhaKey, config.horarioAlmocoFim),
    });
  }
  ocupados.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());

  let maiorVago: { inicio: Date; fim: Date } | null = null;
  let minutosAbertos = 0;
  for (const h of horarios) {
    const abre = combineDateAndTimeBR(amanhaKey, dateToTimeString(h.horaInicio));
    const fecha = combineDateAndTimeBR(amanhaKey, dateToTimeString(h.horaFim));
    if (fecha <= abre) continue;
    minutosAbertos += (fecha.getTime() - abre.getTime()) / 60_000;
    let cursor = abre;
    for (const o of [...ocupados, { inicio: fecha, fim: fecha }]) {
      if (o.fim <= cursor) continue;
      const inicioLivre = cursor;
      const fimLivre = o.inicio < fecha ? o.inicio : fecha;
      if (fimLivre > inicioLivre) {
        const dur = fimLivre.getTime() - inicioLivre.getTime();
        if (!maiorVago || dur > maiorVago.fim.getTime() - maiorVago.inicio.getTime()) {
          maiorVago = { inicio: inicioLivre, fim: fimLivre };
        }
      }
      if (o.fim > cursor) cursor = o.fim;
      if (cursor >= fecha) break;
    }
  }

  if (minutosAbertos <= 0) return null;
  const nomeAmanha = DIAS_LONGOS[parseDateKey(amanhaKey).getDay()];

  if (agendamentos.length === 0) {
    return {
      tipo: "horario-vago",
      titulo: "Amanhã ainda está com a agenda vazia",
      descricao: `Nenhum horário marcado pra ${nomeAmanha}. Um lembrete pros ${vocab.clientes} que estão pra voltar costuma encher a manhã.`,
      href: "/clientes?aba=sumidos",
      cta: "Ver quem chamar",
    };
  }

  if (!maiorVago) return null;
  const minutosVagos =
    (maiorVago.fim.getTime() - maiorVago.inicio.getTime()) / 60_000;
  if (minutosVagos < VAGO_MINIMO_MINUTOS) return null;

  return {
    tipo: "horario-vago",
    titulo: `Amanhã você tem um buraco das ${formatarHoraCurta(maiorVago.inicio)} às ${formatarHoraCurta(maiorVago.fim)}`,
    descricao: `${formatarDuracao(minutosVagos)} sem nada marcado ${parseDateKey(amanhaKey).getDay() % 6 === 0 ? "no" : "na"} ${nomeAmanha}. Dá pra encaixar quem está pra voltar.`,
    href: "/agenda",
    cta: "Abrir agenda",
  };
}

function alertaServicoEmQueda(
  doMes: AtendimentoBase[],
  mesAnteriorAteMesmoDia: AtendimentoBase[],
  diaDoMes: number,
  nomeMesAnterior: string,
): EspelhoAlerta | null {
  if (diaDoMes < 8) return null;
  const contar = (lista: AtendimentoBase[]) => {
    const m = new Map<string, { nome: string; n: number }>();
    for (const a of lista) {
      for (const s of a.servicos) {
        const atual = m.get(s.id) ?? { nome: s.nome, n: 0 };
        atual.n += 1;
        m.set(s.id, atual);
      }
    }
    return m;
  };
  const agora = contar(doMes);
  const antes = contar(mesAnteriorAteMesmoDia);

  let pior: { nome: string; queda: number; atual: number; anterior: number } | null = null;
  for (const [id, a] of antes) {
    if (a.n < 6) continue;
    const atual = agora.get(id)?.n ?? 0;
    const queda = (a.n - atual) / a.n;
    if (queda >= 0.3 && (!pior || queda > pior.queda)) {
      pior = { nome: a.nome, queda, atual, anterior: a.n };
    }
  }
  if (!pior) return null;

  return {
    tipo: "servico-queda",
    titulo: `${pior.nome} caiu ${Math.round(pior.queda * 100)}% este mês`,
    descricao: `${pior.atual} até hoje, contra ${pior.anterior} no mesmo período de ${nomeMesAnterior}.`,
    href: "/relatorios",
    cta: "Ver relatório",
  };
}

function alertaPico(
  atendimentos90d: AtendimentoBase[],
  hojeKey: string,
): EspelhoAlerta | null {
  const inicio30 = startOfDayBR(addDaysKey(hojeKey, -30));
  const fimOntem = endOfDayBR(addDaysKey(hojeKey, -1));
  const porDia = new Map<string, number>();
  for (const a of atendimentos90d) {
    if (a.inicio < inicio30 || a.inicio > fimOntem) continue;
    const k = toDateKeyBR(a.inicio);
    porDia.set(k, (porDia.get(k) ?? 0) + a.cobrado);
  }
  if (porDia.size < 8) return null;

  const dias = [...porDia.entries()];
  const [melhorKey, melhorValor] = dias.reduce((a, b) => (b[1] > a[1] ? b : a));
  const media = dias.reduce((s, [, v]) => s + v, 0) / dias.length;
  const seteDiasAtras = addDaysKey(hojeKey, -7);
  if (melhorKey < seteDiasAtras || melhorValor < media * 1.2) return null;

  const dia = parseDateKey(melhorKey).getDay();
  const [, m, d] = melhorKey.split("-");
  return {
    tipo: "pico",
    titulo: `${nomeDiaPassado(dia)} foi seu melhor dia do mês: ${moeda(melhorValor)}`,
    descricao: `${d}/${m} rendeu ${Math.round((melhorValor / media - 1) * 100)}% acima de um dia normal. Vale entender o que puxou — e repetir.`,
    href: "/relatorios",
    cta: "Ver o dia",
  };
}

// ─── Montagem ───────────────────────────────────────────────────────────

async function calcularEspelho(
  accountId: string,
  scopeId: string,
  scopeType: "unidade" | "account",
  vocab: VocabEspelho,
): Promise<PainelEspelhoData> {
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const scope = buildScopeWhereWithLegacy(accountId, scopeId, scopeType);

  const agora = new Date();
  const hojeKey = toDateKeyBR(agora);
  const [ano, mes, diaDoMes] = hojeKey.split("-").map(Number);
  const diasNoMes = getDaysInMonth(ano, mes);
  const inicioMes = startOfDayBR(`${ano}-${pad2(mes)}-01`);
  const anoAnt = mes === 1 ? ano - 1 : ano;
  const mesAnt = mes === 1 ? 12 : mes - 1;
  const diasMesAnt = getDaysInMonth(anoAnt, mesAnt);
  const inicioMesAnt = startOfDayBR(`${anoAnt}-${pad2(mesAnt)}-01`);
  const fimMesAnt = endOfDayBR(`${anoAnt}-${pad2(mesAnt)}-${pad2(diasMesAnt)}`);
  const mesmoDiaMesAnt = endOfDayBR(
    `${anoAnt}-${pad2(mesAnt)}-${pad2(Math.min(diaDoMes, diasMesAnt))}`,
  );
  const inicio90 = startOfDayBR(addDaysKey(hojeKey, -90));
  const desde = inicio90 < inicioMesAnt ? inicio90 : inicioMesAnt;

  const [
    atendimentos,
    servicos,
    idsNaoVoltaram,
    horarioCount,
    profissionaisAtivos,
    receitaAteOntem,
    receitaHoje,
    receitaMesAnterior,
  ] = await Promise.all([
    carregarAtendimentos(scope, desde, agora),
    prisma.servico.findMany({
      where: { ...scopeWhere, ativo: true },
      select: { id: true, nome: true, duracaoMinutos: true, preco: true },
    }),
    idsClientesNaoVoltaram(scopeWhere, agora),
    prisma.horarioFuncionamento.count({ where: scopeWhere }),
    prisma.profissional.count({ where: { ...scopeWhere, ativo: true } }),
    diaDoMes > 1
      ? receitaTotal(scopeWhere, inicioMes, endOfDayBR(addDaysKey(hojeKey, -1)))
      : Promise.resolve(0),
    receitaTotal(scopeWhere, startOfDayBR(hojeKey), endOfDayBR(hojeKey)),
    receitaTotal(scopeWhere, inicioMesAnt, fimMesAnt),
  ]);

  const atendimentos90d = atendimentos.filter((a) => a.inicio >= inicio90);
  const doMes = atendimentos.filter((a) => a.inicio >= inicioMes);
  const mesAnteriorAteMesmoDia = atendimentos.filter(
    (a) => a.inicio >= inicioMesAnt && a.inicio <= mesmoDiaMesAnt,
  );

  const ticketMedio90 =
    atendimentos90d.length > 0
      ? atendimentos90d.reduce((s, a) => s + a.cobrado, 0) / atendimentos90d.length
      : 0;
  // "Não voltaram" só faz sentido depois de 30 dias de operação.
  const temAtendimentoAntigo = atendimentos90d.some(
    (a) => diasEntre(a.inicio, agora) >= 30,
  );

  const nomeMes = MESES[mes - 1];
  const nomeMesAnterior = MESES[mesAnt - 1];

  const previsao: EspelhoPrevisao | null =
    diaDoMes >= DIA_MINIMO_PREVISAO && receitaAteOntem > 0
      ? {
          realizado: receitaAteOntem + receitaHoje,
          // Ritmo pelos dias fechados — o dia de hoje ainda está acontecendo.
          projecao: Math.max(
            receitaAteOntem + receitaHoje,
            (receitaAteOntem / (diaDoMes - 1)) * diasNoMes,
          ),
          mediaDia: receitaAteOntem / (diaDoMes - 1),
          diasRestantes: diasNoMes - diaDoMes,
          mesAnterior: receitaMesAnterior > 0 ? receitaMesAnterior : null,
          nomeMes,
          nomeMesAnterior,
        }
      : null;

  const [clienteSumido, horarioVago] = await Promise.all([
    alertaClienteSumido(scope, agora, vocab),
    alertaHorarioVagoAmanha(scopeWhere, scope, hojeKey, vocab),
  ]);

  const alertas = [
    clienteSumido,
    horarioVago,
    alertaServicoEmQueda(doMes, mesAnteriorAteMesmoDia, diaDoMes, nomeMesAnterior),
    alertaPico(atendimentos90d, hojeKey),
  ].filter((a): a is EspelhoAlerta => a != null);

  return {
    melhorDia: calcularMelhorDia(atendimentos, hojeKey),
    rentabilidade: calcularRentabilidade(
      servicos.map((s) => ({ ...s, preco: Number(s.preco) })),
      atendimentos90d,
    ),
    naoVoltaram: temAtendimentoAntigo
      ? {
          total: idsNaoVoltaram.length,
          ticketMedio: ticketMedio90,
          potencial: idsNaoVoltaram.length * ticketMedio90,
        }
      : null,
    ganhoHora: calcularGanhoHora(doMes, mesAnteriorAteMesmoDia),
    equipe: calcularEquipe(doMes),
    previsao,
    alertas,
    temHistorico: atendimentos90d.length > 0,
    temServicos: servicos.length > 0,
    temServicosComDuracao: servicos.some((s) => s.duracaoMinutos > 0),
    temHorario: horarioCount > 0,
    profissionaisAtivos,
    calculadoEm: agora.toISOString(),
  };
}

// ─── Cache em memória (stale-while-revalidate) ──────────────────────────
//
// As agregações varrem 90 dias de atendimentos. O Bloco 1 (hoje) continua
// ao vivo; o Espelho aceita alguns minutos de atraso. Servimos o valor
// antigo enquanto recalculamos em segundo plano, e descartamos por
// completo depois de STALE_MS ou na virada do dia.

const FRESH_MS = 3 * 60_000;
const STALE_MS = 30 * 60_000;

type Entrada = {
  valor: PainelEspelhoData;
  em: number;
  dia: string;
  recalculando?: Promise<PainelEspelhoData>;
};

const cache = new Map<string, Entrada>();

export async function getPainelEspelho(
  accountId: string,
  vocab: VocabEspelho = { cliente: "cliente", clientes: "clientes" },
): Promise<PainelEspelhoData> {
  const { scopeId, scopeType } = await resolveQueryScope(accountId);
  const chave = `${accountId}:${scopeType}:${scopeId}`;
  const dia = toDateKeyBR(new Date());

  const recalcular = () => {
    const promessa = calcularEspelho(accountId, scopeId, scopeType, vocab).then(
      (valor) => {
        cache.set(chave, { valor, em: Date.now(), dia });
        return valor;
      },
    );
    const atual = cache.get(chave);
    if (atual) atual.recalculando = promessa;
    promessa.catch(() => {
      const e = cache.get(chave);
      if (e) e.recalculando = undefined;
    });
    return promessa;
  };

  const entrada = cache.get(chave);
  const idade = entrada ? Date.now() - entrada.em : Infinity;

  if (!entrada || entrada.dia !== dia || idade > STALE_MS) {
    return entrada?.recalculando ?? recalcular();
  }
  if (idade > FRESH_MS && !entrada.recalculando) {
    void recalcular().catch(() => undefined);
  }
  return entrada.valor;
}
