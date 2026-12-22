import "server-only";

import { startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import type { ModuloId } from "@/lib/modulos-unidade";
import {
  getPainelDinheiro,
  pendenciasDashboard,
  type PainelDinheiroData,
  type PendenciasDashboard,
} from "@/lib/painel-dinheiro";
import { prisma } from "@/lib/prisma";

/**
 * Dashboard do pet shop: o mesmo painel "dinheiro primeiro" da barbearia, com
 * KPIs e insights de pet. Cada KPI pertence a um módulo e só vem com ele ligado.
 */

export type PainelPetKpi = {
  id: string;
  rotulo: string;
  valor: string;
  /** Linha de apoio ("de 10 vagas", "2 saídas"). */
  detalhe?: string;
  /** Slug de `servico-icons` (pata, osso, banho, tosa...). */
  icone: string;
  href: string;
  /** Lotado / atenção: destaca o card. */
  cheio?: boolean;
};

export type PainelPetInsight = {
  id: string;
  icone: string;
  texto: string;
  href: string;
  /** Texto do link (padrão: "Ver pets →"). */
  cta?: string;
};

export type PainelPetData = {
  dinheiro: PainelDinheiroData;
  kpis: PainelPetKpi[];
  insights: PainelPetInsight[];
  pendencias: PendenciasDashboard;
};

/** KPIs extras de um módulo (passeios em grupo, hospedagem). */
export type KpisDoModulo = (
  unidadeId: string,
  agora: Date,
) => Promise<PainelPetKpi[]>;

function somarDias(dateKey: string, dias: number): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

export async function getPainelPet(
  unidade: { id: string; subSegmento: string | null },
  modulos: readonly ModuloId[],
  extras: Partial<Record<ModuloId, KpisDoModulo>> = {},
  agora = new Date(),
): Promise<PainelPetData> {
  const ligado = (id: ModuloId) => modulos.includes(id);
  const unidadeId = unidade.id;
  const hojeKey = toDateKeyBR(agora);
  const inicioHoje = startOfDayBR(hojeKey);
  const inicioAmanha = startOfDayBR(somarDias(hojeKey, 1));
  const inicioMes = startOfDayBR(`${hojeKey.slice(0, 7)}-01`);
  const daqui15 = startOfDayBR(somarDias(hojeKey, 15));

  const [
    dinheiro,
    pendencias,
    atendimentosHoje,
    primeirosAtendimentos,
    pacotesAtivos,
    retornosAtrasados,
    vacinasVencendo,
    kpisExtras,
  ] = await Promise.all([
    getPainelDinheiro(unidadeId, null, agora, { pet: true }),
    pendenciasDashboard(unidadeId, modulos, agora),
    prisma.agendamento.count({
      where: {
        unidadeId,
        dataHoraInicio: { gte: inicioHoje, lt: inicioAmanha },
        status: { notIn: ["CANCELADO"] },
      },
    }),
    // Tutor novo = primeiro atendimento (não cancelado) caiu neste mês.
    ligado("tutores")
      ? prisma.agendamento.groupBy({
          by: ["clienteId"],
          where: { unidadeId, status: { notIn: ["CANCELADO"] } },
          _min: { dataHoraInicio: true },
          having: { dataHoraInicio: { _min: { gte: inicioMes } } },
        })
      : Promise.resolve([]),
    ligado("pacotes")
      ? prisma.pacoteSessoes.findMany({
          where: {
            unidadeId,
            status: "ATIVO",
            OR: [
              { validade: null },
              { validade: { gte: inicioHoje } },
              { permiteUsarExpirado: true },
            ],
          },
          select: { totalSessoes: true, sessoesUsadas: true },
        })
      : Promise.resolve([]),
    ligado("pets")
      ? prisma.pet.count({
          where: {
            unidadeId,
            proximoRetorno: { lt: inicioHoje },
            agendamentos: {
              none: {
                dataHoraInicio: { gte: agora },
                status: { notIn: ["CANCELADO", "FALTOU"] },
              },
            },
          },
        })
      : Promise.resolve(0),
    ligado("pets")
      ? prisma.pet.count({
          where: {
            unidadeId,
            vacinas: { some: { proximaDose: { gte: inicioHoje, lt: daqui15 } } },
          },
        })
      : Promise.resolve(0),
    Promise.all(
      Object.entries(extras)
        .filter(([id]) => ligado(id as ModuloId))
        .map(([, fn]) => fn!(unidadeId, agora)),
    ).then((listas) => listas.flat()),
  ]);

  const atendimentosLigado = ligado("atendimentos") || ligado("agenda");
  const pacotes = pacotesAtivos.filter((p) => p.sessoesUsadas < p.totalSessoes).length;
  const pacoteRotulo =
    unidade.subSegmento === "BANHO_TOSA"
      ? "Pacotes de banho ativos"
      : unidade.subSegmento === "DOG_WALKER"
        ? "Pacotes de passeio ativos"
        : "Pacotes ativos";
  const reais = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });

  const kpis: PainelPetKpi[] = [
    ...(atendimentosLigado
      ? [
          {
            id: "atendimentos-hoje",
            rotulo: "Atendimentos hoje",
            valor: String(atendimentosHoje),
            icone: "banho",
            href: ligado("agenda") ? "/agenda" : "/atendimentos",
          },
        ]
      : []),
    ...(ligado("financeiro")
      ? [
          {
            id: "faturamento-mes",
            rotulo: "Faturamento do mês",
            valor: reais.format(dinheiro.receita.mes),
            icone: "osso",
            href: "/financeiro",
          },
        ]
      : []),
    ...(ligado("tutores")
      ? [
          {
            id: "tutores-novos",
            rotulo: "Tutores novos no mês",
            valor: String(primeirosAtendimentos.length),
            icone: "cachorro",
            href: "/clientes",
          },
        ]
      : []),
    ...(ligado("pacotes")
      ? [
          {
            id: "pacotes-ativos",
            rotulo: pacoteRotulo,
            valor: String(pacotes),
            icone: "pata",
            href: "/clube",
          },
        ]
      : []),
    ...kpisExtras,
  ];

  const insights: PainelPetInsight[] = [];
  if (retornosAtrasados > 0) {
    insights.push({
      id: "retornos",
      icone: "🛁",
      texto: `${retornosAtrasados} ${plural(retornosAtrasados, "pet passou da data do próximo banho e não tem horário marcado", "pets passaram da data do próximo banho e não têm horário marcado")}. Um lembrete pro tutor traz de volta.`,
      href: "/pets",
    });
  }
  if (vacinasVencendo > 0) {
    insights.push({
      id: "vacinas",
      icone: "💉",
      texto: `${vacinasVencendo} ${plural(vacinasVencendo, "pet tem vacina", "pets têm vacina")} vencendo nos próximos 15 dias. Avise o tutor antes do próximo atendimento.`,
      href: "/pets",
    });
  }

  return { dinheiro, kpis, insights, pendencias };
}
