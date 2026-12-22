import "server-only";

import { getDiaSemanaFromDateKey, startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { calcularDiagnostico, respostasDiagnosticoSchema } from "@/lib/diagnostico-barbearia";
import { formatarMoeda } from "@/lib/format";
import { FONTES_META, parseRegras, pluralServico, type RegraMeta, type TipoMeta } from "@/lib/metas-modelos";
import { prisma } from "@/lib/prisma";

/**
 * Metas com fonte, regra e conta:
 * - CAIXINHA com regras: o acumulado é o que o dono marcou como "Separei"
 *   (o Poeira Tecnologia não guarda dinheiro); a semana sugere quanto separar.
 * - CAIXINHA antiga (sem regras): receita bruta desde a criação (v1).
 * - FATURAMENTO: receita do mês contra a meta, com o ritmo por dia útil.
 * - CLIENTES: novos clientes no mês ou assinantes ativos do clube.
 */

const DIA_MS = 24 * 60 * 60 * 1000;

export type MetaCaixinhaResumo = {
  id: string;
  nome: string;
  valorTotal: number;
  acumulado: number;
  percentual: number;
  /** null = sem ritmo pra estimar. 0 = já atingiu. */
  diasRestantes: number | null;
  criadaEm: string;
  conquistadaEm: string | null;
  tipo: TipoMeta;
  /** "reais" ou "clientes" (meta de clientes conta pessoas). */
  medida: "reais" | "clientes";
  regras: RegraMeta[];
  /** Caixinha com regras: "Separe R$ 120 esta semana". */
  semana: { sugerido: number; separado: number; partes: Array<{ rotulo: string; valor: number }> } | null;
  /** "faltam R$ 1.800: 45 cortes de R$ 40, ou cerca de 6 semanas no ritmo de hoje". */
  traducao: string | null;
  /** Marco (25/50/75/100) batido e ainda não avisado no Dashboard. */
  marcoPendente: number | null;
};

export type MetaHistoricoItem = {
  id: string;
  nome: string;
  valorTotal: number;
  criadaEm: string;
  conquistadaEm: string | null;
  arquivadaEm: string | null;
  diasParaConquistar: number | null;
};

async function receitaDesde(unidadeId: string, desde: Date, ate?: Date) {
  const r = await prisma.movimentoFinanceiro.aggregate({
    where: {
      unidadeId,
      tipo: "RECEITA",
      data: ate ? { gte: desde, lt: ate } : { gte: desde },
    },
    _sum: { valor: true },
  });
  return Number(r._sum.valor ?? 0);
}

/**
 * Receita média por dia corrido: últimos 7 dias quando já há uma semana de
 * dados; senão a projeção do diagnóstico (faturamento do mês ÷ 30).
 */
export async function ritmoDiario(
  unidadeId: string,
  diagnostico: unknown,
  agora = new Date(),
): Promise<number> {
  const primeira = await prisma.movimentoFinanceiro.findFirst({
    where: { unidadeId, tipo: "RECEITA" },
    orderBy: { data: "asc" },
    select: { data: true },
  });
  const seteDiasAtras = new Date(agora.getTime() - 7 * DIA_MS);
  if (primeira && primeira.data <= seteDiasAtras) {
    return (await receitaDesde(unidadeId, seteDiasAtras)) / 7;
  }
  const d = respostasDiagnosticoSchema.safeParse(diagnostico);
  if (d.success) return calcularDiagnostico(d.data).faturamentoMes / 30;
  if (primeira) {
    const dias = Math.max(1, (agora.getTime() - primeira.data.getTime()) / DIA_MS);
    return (await receitaDesde(unidadeId, primeira.data)) / dias;
  }
  return 0;
}

export function diasParaAtingir(falta: number, ritmo: number): number | null {
  if (falta <= 0) return 0;
  if (ritmo <= 0) return null;
  return Math.ceil(falta / ritmo);
}

function segundaDaSemana(agora: Date): Date {
  const hojeKey = toDateKeyBR(agora);
  const d = new Date(`${hojeKey}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = segunda
  d.setUTCDate(d.getUTCDate() - dow);
  return startOfDayBR(d.toISOString().slice(0, 10));
}

async function receitaPorOrigem(unidadeId: string, desde: Date, ate: Date, origem?: "PRODUTO" | "PLANO") {
  const r = await prisma.movimentoFinanceiro.aggregate({
    where: { unidadeId, tipo: "RECEITA", ...(origem ? { origem } : {}), data: { gte: desde, lt: ate } },
    _sum: { valor: true },
    _count: { id: true },
  });
  return { valor: Number(r._sum.valor ?? 0), quantidade: r._count.id };
}

/** Quanto cada regra rende numa janela (semana atual ou últimos 7 dias). */
async function valorDasRegras(unidadeId: string, regras: RegraMeta[], desde: Date, ate: Date) {
  const partes: Array<{ rotulo: string; valor: number }> = [];
  for (const r of regras) {
    const rotulo = FONTES_META.find((f) => f.id === r.fonte)?.rotulo ?? r.fonte;
    let base = { valor: 0, quantidade: 0 };
    if (r.fonte === "LUCRO") {
      const [rec, desp] = await Promise.all([
        receitaPorOrigem(unidadeId, desde, ate),
        prisma.movimentoFinanceiro.aggregate({
          where: { unidadeId, tipo: "DESPESA", data: { gte: desde, lt: ate } },
          _sum: { valor: true },
        }),
      ]);
      base = { valor: Math.max(0, rec.valor - Number(desp._sum.valor ?? 0)), quantidade: 1 };
    } else if (r.fonte === "PRODUTOS") {
      base = await receitaPorOrigem(unidadeId, desde, ate, "PRODUTO");
    } else if (r.fonte === "CLUBE") {
      base = await receitaPorOrigem(unidadeId, desde, ate, "PLANO");
    } else if (r.fonte === "SERVICO" && r.servicoId) {
      const itens = await prisma.agendamentoItem.aggregate({
        where: {
          servicoId: r.servicoId,
          agendamento: { unidadeId, status: "COMPARECEU", dataHoraInicio: { gte: desde, lt: ate } },
        },
        _sum: { valor: true },
        _count: { id: true },
      });
      base = { valor: Number(itens._sum.valor ?? 0), quantidade: itens._count.id };
    }
    const valor =
      r.fonte === "SEMANAL" || (r.fonte === "LUCRO" && r.tipo === "FIXO")
        ? r.valor
        : r.tipo === "PERCENTUAL"
          ? (base.valor * r.valor) / 100
          : base.quantidade * r.valor;
    partes.push({
      rotulo:
        r.fonte === "SEMANAL"
          ? `Valor fixo da semana`
          : r.tipo === "PERCENTUAL"
            ? `${r.valor}% de ${rotulo.toLowerCase()}`
            : `${formatarMoeda(r.valor)} ${FONTES_META.find((f) => f.id === r.fonte)?.fixo.replace(/^R\$ /, "")}`,
      valor: Math.round(valor * 100) / 100,
    });
  }
  return { total: partes.reduce((a, p) => a + p.valor, 0), partes };
}

/** Dias que o negócio abre daqui até o fim do mês (hoje incluso). */
async function diasUteisRestantes(unidadeId: string, agora: Date) {
  const horarios = await prisma.horarioFuncionamento.findMany({ where: { unidadeId }, select: { diaSemana: true } });
  const abertos = new Set(horarios.map((h) => h.diaSemana));
  const hojeKey = toDateKeyBR(agora);
  const [ano, mes] = hojeKey.split("-").map(Number);
  let dias = 0;
  for (let d = new Date(`${hojeKey}T12:00:00Z`); d.getUTCMonth() + 1 === mes && d.getUTCFullYear() === ano; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    if (abertos.size === 0 || abertos.has(getDiaSemanaFromDateKey(key))) dias += 1;
  }
  return dias;
}

/** Serviço que mais sai (com preço), pra traduzir reais em atendimentos. */
async function servicoReferencia(unidadeId: string) {
  const top = await prisma.agendamentoItem.groupBy({
    by: ["servicoId"],
    where: { agendamento: { unidadeId, status: "COMPARECEU" }, valor: { gt: 0 } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 1,
  });
  const servico = top[0]
    ? await prisma.servico.findUnique({ where: { id: top[0].servicoId }, select: { nome: true, preco: true } })
    : await prisma.servico.findFirst({
        where: { unidadeId, ativo: true, preco: { gt: 0 }, tipo: "PADRAO" },
        orderBy: { preco: "asc" },
        select: { nome: true, preco: true },
      });
  return servico && Number(servico.preco) > 0 ? { nome: servico.nome, preco: Number(servico.preco) } : null;
}

const MARCOS = [25, 50, 75, 100];

let createdAtConfiavelDesde: Date | null | undefined;

/**
 * Cliente.createdAt chegou na migration 0071: quem já existia ganhou a data
 * dela, não a do cadastro. O campo só vale a partir do primeiro mês INTEIRO
 * depois que a migration rodou neste banco (lido de _prisma_migrations, então
 * vale pro dia do deploy em cada ambiente). Antes disso, "cliente novo no
 * mês" é quem teve o primeiro atendimento no mês.
 */
async function clienteCreatedAtConfiavelDesde(): Promise<Date | null> {
  if (createdAtConfiavelDesde !== undefined) return createdAtConfiavelDesde;
  const linhas = await prisma.$queryRaw<Array<{ finished_at: Date | null }>>`
    SELECT finished_at FROM _prisma_migrations
    WHERE migration_name = '0071_cliente_created_at' AND finished_at IS NOT NULL
    LIMIT 1`;
  const rodou = linhas[0]?.finished_at;
  if (!rodou) return (createdAtConfiavelDesde = null);
  const [ano, mes] = toDateKeyBR(rodou).split("-").map(Number);
  const proximo = mes === 12 ? `${ano + 1}-01-01` : `${ano}-${String(mes + 1).padStart(2, "0")}-01`;
  return (createdAtConfiavelDesde = startOfDayBR(proximo));
}

async function clientesNovosNoMes(unidadeId: string, inicioMes: Date): Promise<number> {
  const desde = await clienteCreatedAtConfiavelDesde();
  if (desde && inicioMes >= desde) {
    return prisma.cliente.count({ where: { unidadeId, createdAt: { gte: inicioMes } } });
  }
  // Cliente novo = primeiro atendimento neste mês.
  return prisma.cliente.count({
    where: {
      unidadeId,
      agendamentos: { some: { dataHoraInicio: { gte: inicioMes }, status: { not: "CANCELADO" } } },
      NOT: { agendamentos: { some: { dataHoraInicio: { lt: inicioMes } } } },
    },
  });
}

/**
 * Meta ativa com o acumulado. Se bateu o valor, grava `conquistadaEm` aqui
 * mesmo (a meta segue "ativa" até o dono ver a celebração e criar a próxima).
 */
export async function getMetaAtiva(
  unidadeId: string,
  diagnostico: unknown,
): Promise<MetaCaixinhaResumo | null> {
  const meta = await prisma.metaCaixinha.findFirst({
    where: { unidadeId, ativa: true },
    orderBy: { criadaEm: "desc" },
    include: { separacoes: { select: { valor: true, semanaInicio: true } } },
  });
  if (!meta) return null;

  const agora = new Date();
  const tipo = (["CAIXINHA", "FATURAMENTO", "CLIENTES"].includes(meta.tipo) ? meta.tipo : "CAIXINHA") as TipoMeta;
  const regras = parseRegras(meta.regras);
  const valorTotal = Number(meta.valorTotal);
  const inicioMes = startOfDayBR(`${toDateKeyBR(agora).slice(0, 7)}-01`);
  const segunda = segundaDaSemana(agora);
  const amanha = new Date(agora.getTime() + DIA_MS);

  let acumulado = 0;
  let semana: MetaCaixinhaResumo["semana"] = null;
  let ritmoPorDia = 0;
  if (tipo === "FATURAMENTO") {
    acumulado = await receitaDesde(unidadeId, inicioMes);
    ritmoPorDia = await ritmoDiario(unidadeId, diagnostico, agora);
  } else if (tipo === "CLIENTES") {
    acumulado =
      meta.clientesTipo === "ASSINANTES"
        ? await prisma.planoAssinatura.count({ where: { unidadeId, status: "ATIVA" } })
        : await clientesNovosNoMes(unidadeId, inicioMes);
  } else if (regras.length > 0) {
    acumulado = meta.separacoes.reduce((a, s) => a + Number(s.valor), 0);
    const separado = meta.separacoes
      .filter((s) => s.semanaInicio.getTime() === segunda.getTime())
      .reduce((a, s) => a + Number(s.valor), 0);
    const daSemana = await valorDasRegras(unidadeId, regras, segunda, amanha);
    semana = {
      sugerido: Math.max(0, Math.round((daSemana.total - separado) * 100) / 100),
      separado,
      partes: daSemana.partes,
    };
    const ultimos7 = await valorDasRegras(unidadeId, regras, new Date(agora.getTime() - 7 * DIA_MS), amanha);
    ritmoPorDia = ultimos7.total / 7;
  } else {
    acumulado = await receitaDesde(unidadeId, meta.criadaEm);
    ritmoPorDia = await ritmoDiario(unidadeId, diagnostico, agora);
  }

  let conquistadaEm = meta.conquistadaEm;
  if (!conquistadaEm && valorTotal > 0 && acumulado >= valorTotal) {
    conquistadaEm = new Date();
    await prisma.metaCaixinha.update({ where: { id: meta.id }, data: { conquistadaEm } });
  }

  const percentual = valorTotal > 0 ? Math.min(100, (acumulado / valorTotal) * 100) : 0;
  const falta = Math.max(0, valorTotal - acumulado);
  const medida = tipo === "CLIENTES" ? "clientes" : "reais";

  let traducao: string | null = null;
  if (falta > 0) {
    if (tipo === "CLIENTES") {
      const dias = await diasUteisRestantes(unidadeId, agora);
      const quem = meta.clientesTipo === "ASSINANTES" ? "assinantes" : "clientes novos";
      traducao = `faltam ${Math.ceil(falta)} ${quem}${tipo === "CLIENTES" && meta.clientesTipo !== "ASSINANTES" ? ` em ${dias} ${dias === 1 ? "dia útil" : "dias úteis"}` : ""}`;
    } else {
      const ref = await servicoReferencia(unidadeId);
      const partes = [`faltam ${formatarMoeda(falta)}`];
      if (ref) {
        const n = Math.ceil(falta / ref.preco);
        partes.push(`: ${n} ${pluralServico(ref.nome, n)} de ${formatarMoeda(ref.preco)}`);
      }
      if (tipo === "FATURAMENTO") {
        const dias = await diasUteisRestantes(unidadeId, agora);
        if (dias > 0 && ref) {
          partes.push(` em ${dias} ${dias === 1 ? "dia útil" : "dias úteis"}, ${Math.ceil(falta / ref.preco / dias)} por dia`);
        } else if (dias > 0) {
          partes.push(` em ${dias} ${dias === 1 ? "dia útil" : "dias úteis"}`);
        }
      } else if (ritmoPorDia > 0) {
        const semanas = Math.ceil(falta / (ritmoPorDia * 7));
        partes.push(`, ou cerca de ${semanas} ${semanas === 1 ? "semana" : "semanas"} no ritmo de hoje`);
      }
      traducao = partes.join("");
    }
  }

  const marcoPendente =
    [...MARCOS].reverse().find((m) => percentual >= m && !meta.marcosAvisados.includes(m)) ?? null;

  return {
    id: meta.id,
    nome: meta.nome,
    valorTotal,
    acumulado,
    percentual,
    diasRestantes: diasParaAtingir(falta, ritmoPorDia),
    criadaEm: meta.criadaEm.toISOString(),
    conquistadaEm: conquistadaEm?.toISOString() ?? null,
    tipo,
    medida,
    regras,
    semana,
    traducao,
    marcoPendente,
  };
}

export async function getHistoricoMetas(
  unidadeId: string,
): Promise<MetaHistoricoItem[]> {
  const metas = await prisma.metaCaixinha.findMany({
    where: { unidadeId, ativa: false },
    orderBy: { criadaEm: "desc" },
    take: 50,
  });
  return metas.map((m) => ({
    id: m.id,
    nome: m.nome,
    valorTotal: Number(m.valorTotal),
    criadaEm: m.criadaEm.toISOString(),
    conquistadaEm: m.conquistadaEm?.toISOString() ?? null,
    arquivadaEm: m.arquivadaEm?.toISOString() ?? null,
    diasParaConquistar: m.conquistadaEm
      ? diasEntre(m.criadaEm, m.conquistadaEm)
      : null,
  }));
}

export function diasEntre(inicio: Date, fim: Date): number {
  return Math.max(1, Math.ceil((fim.getTime() - inicio.getTime()) / DIA_MS));
}
