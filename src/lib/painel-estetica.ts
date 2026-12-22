import "server-only";

import { startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import type { ModuloId } from "@/lib/modulos-unidade";
import { getPainelDinheiro, pendenciasDashboard } from "@/lib/painel-dinheiro";
import type { PainelPetData, PainelPetInsight, PainelPetKpi } from "@/lib/painel-pet";
import { prisma } from "@/lib/prisma";

/**
 * Dashboard da estética: o mesmo painel "dinheiro primeiro" do pet shop. Os
 * avisos são dinheiro parado — cliente que sumiu e sessão paga sem horário.
 */

const DIAS_SUMIDA = 45;

function somarDias(dateKey: string, dias: number): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

export async function getPainelEstetica(
  unidade: { id: string },
  modulos: readonly ModuloId[],
  agora = new Date(),
): Promise<PainelPetData> {
  const ligado = (id: ModuloId) => modulos.includes(id);
  const unidadeId = unidade.id;
  const hojeKey = toDateKeyBR(agora);
  const inicioHoje = startOfDayBR(hojeKey);
  const inicioAmanha = startOfDayBR(somarDias(hojeKey, 1));
  const inicioMes = startOfDayBR(`${hojeKey.slice(0, 7)}-01`);
  const corteSumida = startOfDayBR(somarDias(hojeKey, -DIAS_SUMIDA));
  const horarioFuturo = {
    dataHoraInicio: { gte: agora },
    status: { notIn: ["CANCELADO" as const, "FALTOU" as const] },
  };

  const [dinheiro, pendencias, atendimentosHoje, clientesNovas, pacotesAtivos, sumidas] =
    await Promise.all([
      getPainelDinheiro(unidadeId, null, agora, { estetica: true }),
      pendenciasDashboard(unidadeId, modulos, agora),
      prisma.agendamento.count({
        where: {
          unidadeId,
          dataHoraInicio: { gte: inicioHoje, lt: inicioAmanha },
          status: { notIn: ["CANCELADO"] },
        },
      }),
      ligado("clientes")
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
            select: {
              totalSessoes: true,
              sessoesUsadas: true,
              cliente: {
                select: { agendamentos: { where: horarioFuturo, take: 1, select: { id: true } } },
              },
            },
          })
        : Promise.resolve([]),
      // Já veio (atendimento concluído), a última visita passou de 45 dias e
      // não tem nada marcado.
      ligado("clientes")
        ? prisma.cliente.count({
            where: {
              unidadeId,
              agendamentos: {
                some: { status: "COMPARECEU" },
                none: { status: "COMPARECEU", dataHoraInicio: { gte: corteSumida } },
              },
              AND: [{ agendamentos: { none: horarioFuturo } }],
            },
          })
        : Promise.resolve(0),
    ]);

  const reais = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
  const pacotesComSaldo = pacotesAtivos.filter((p) => p.sessoesUsadas < p.totalSessoes);
  // Sessão já paga e nenhum horário pela frente: a cliente esqueceu.
  const sessoesParadas = pacotesComSaldo.filter((p) => p.cliente.agendamentos.length === 0).length;

  const kpis: PainelPetKpi[] = [
    ...(ligado("agenda") || ligado("atendimentos")
      ? [
          {
            id: "atendimentos-hoje",
            rotulo: "Atendimentos hoje",
            valor: String(atendimentosHoje),
            icone: "sparkles",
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
            icone: "gema",
            href: "/financeiro",
          },
        ]
      : []),
    ...(ligado("clientes")
      ? [
          {
            id: "clientes-novas",
            rotulo: "Clientes novas no mês",
            valor: String(clientesNovas.length),
            icone: "coracao",
            href: "/clientes",
          },
        ]
      : []),
    ...(ligado("pacotes")
      ? [
          {
            id: "pacotes-ativos",
            rotulo: "Pacotes em andamento",
            valor: String(pacotesComSaldo.length),
            icone: "estrela",
            href: "/clube",
          },
        ]
      : []),
  ];

  const insights: PainelPetInsight[] = [];
  if (sumidas > 0) {
    insights.push({
      id: "sumidas",
      icone: "💌",
      texto: `${sumidas} ${plural(sumidas, "cliente não volta", "clientes não voltam")} há mais de ${DIAS_SUMIDA} dias e não ${plural(sumidas, "tem", "têm")} horário marcado. Uma mensagem com um horário livre traz de volta.`,
      href: "/clientes?aba=sumidos",
      cta: "Ver quem chamar →",
    });
  }
  if (sessoesParadas > 0) {
    insights.push({
      id: "sessoes-paradas",
      icone: "🗓️",
      texto: `${sessoesParadas} ${plural(sessoesParadas, "cliente tem sessões pagas", "clientes têm sessões pagas")} e nenhum horário marcado. Marque a próxima antes que ${plural(sessoesParadas, "ela esqueça", "elas esqueçam")}.`,
      href: "/clube",
      cta: "Ver pacotes →",
    });
  }

  return { dinheiro, kpis, insights, pendencias };
}
