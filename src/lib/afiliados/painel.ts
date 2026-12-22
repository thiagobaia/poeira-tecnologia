/**
 * Dados do painel do afiliado (/afiliados/painel). Só servidor.
 *
 * Funil de um período [de, ate):
 * - cliques: afiliado_cliques no período;
 * - cadastros: indicações (afiliado_indicacoes) criadas no período;
 * - pagantes: contas indicadas cujo 1º pagamento (1ª comissão) caiu no período.
 * Por campanha (sub/UTM) a leitura é por coorte: dos cadastros do período,
 * quantos estão em teste, pagando ou cancelados, e quanto já geraram de comissão.
 */
import "server-only";

import { cache } from "react";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const FUSO = "America/Sao_Paulo";

// ---------------------------------------------------------------- Sessão

export const afiliadoDaSessao = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  const afiliado = await prisma.afiliado.findFirst({ where: { userId: session.user.id } });
  return afiliado ? { session, afiliado } : null;
});

// ---------------------------------------------------------------- Níveis

export type Nivel = { nivel: number; nome: string; percentual: number; clientesMinimos: number };

/** Níveis configurados no admin (/admin/afiliados/configuracoes). Nunca fixos no código. */
export const niveisComissao = cache(async (): Promise<Nivel[]> => {
  const n = await prisma.nivelComissao.findMany({ orderBy: { nivel: "asc" } });
  return n.map((x) => ({ nivel: x.nivel, nome: x.nome, percentual: Number(x.percentual), clientesMinimos: x.clientesMinimos }));
});

export type NivelInfo = {
  atual: Nivel | null;
  proximo: Nivel | null;
  ativos: number;
  faltam: number;
  /** 0–1 dentro da faixa do nível atual até o próximo. */
  progresso: number;
};

export function nivelInfo(niveis: Nivel[], nivelAtual: number, ativos: number): NivelInfo {
  const atual = niveis.find((n) => n.nivel === nivelAtual) ?? niveis[0] ?? null;
  const proximo = atual ? (niveis.find((n) => n.nivel > atual.nivel) ?? null) : null;
  if (!proximo) return { atual, proximo, ativos, faltam: 0, progresso: 1 };
  const base = atual?.clientesMinimos ?? 0;
  const faixa = Math.max(1, proximo.clientesMinimos - base);
  return {
    atual,
    proximo,
    ativos,
    faltam: Math.max(0, proximo.clientesMinimos - ativos),
    progresso: Math.min(1, Math.max(0, (ativos - base) / faixa)),
  };
}

// ---------------------------------------------------------------- Datas (fuso de São Paulo, sem horário de verão)

/** "2026-11-11" do dia em São Paulo. */
export function diaSP(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function inicioDoDiaSP(ymd: string): Date {
  return new Date(`${ymd}T00:00:00-03:00`);
}
export function somarDias(d: Date, dias: number): Date {
  return new Date(d.getTime() + dias * 86_400_000);
}
export function inicioDoMesSP(agora = new Date()): Date {
  return inicioDoDiaSP(`${diaSP(agora).slice(0, 7)}-01`);
}
export function inicioDoMesAnteriorSP(agora = new Date()): Date {
  const [a, m] = diaSP(agora).slice(0, 7).split("-").map(Number);
  const ano = m === 1 ? a - 1 : a;
  const mes = m === 1 ? 12 : m - 1;
  return inicioDoDiaSP(`${ano}-${String(mes).padStart(2, "0")}-01`);
}

export type PeriodoId = "hoje" | "7" | "30" | "mes" | "custom";
export type Periodo = { id: PeriodoId; de: Date; ate: Date; rotulo: string; deYmd: string; ateYmd: string };

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** Período da URL (?p=hoje|7|30|mes|custom&de=YYYY-MM-DD&ate=YYYY-MM-DD). `ate` é exclusivo. */
export function periodoDaUrl(sp: { p?: string; de?: string; ate?: string }, agora = new Date()): Periodo {
  const hoje = diaSP(agora);
  const amanha = somarDias(inicioDoDiaSP(hoje), 1);
  const fmt = (d: Date) => diaSP(d);
  if (sp.p === "custom" && sp.de && sp.ate && YMD.test(sp.de) && YMD.test(sp.ate)) {
    let [a, b] = [sp.de, sp.ate].sort();
    if (b > hoje) b = hoje;
    if (a > b) a = b;
    const de = inicioDoDiaSP(a);
    const ate = somarDias(inicioDoDiaSP(b), 1);
    // Teto de 366 dias para a consulta não explodir.
    const deLimitado = ate.getTime() - de.getTime() > 366 * 86_400_000 ? somarDias(ate, -366) : de;
    return { id: "custom", de: deLimitado, ate, rotulo: `${formatarDia(deLimitado)} a ${formatarDia(somarDias(ate, -1))}`, deYmd: fmt(deLimitado), ateYmd: b };
  }
  if (sp.p === "hoje") return { id: "hoje", de: inicioDoDiaSP(hoje), ate: amanha, rotulo: "Hoje", deYmd: hoje, ateYmd: hoje };
  if (sp.p === "7") {
    const de = somarDias(amanha, -7);
    return { id: "7", de, ate: amanha, rotulo: "Últimos 7 dias", deYmd: fmt(de), ateYmd: hoje };
  }
  if (sp.p === "mes") {
    const de = inicioDoMesSP(agora);
    return { id: "mes", de, ate: amanha, rotulo: "Este mês", deYmd: fmt(de), ateYmd: hoje };
  }
  const de = somarDias(amanha, -30);
  return { id: "30", de, ate: amanha, rotulo: "Últimos 30 dias", deYmd: fmt(de), ateYmd: hoje };
}

export function formatarDia(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "short" }).format(d).replace(".", "");
}
export function nomeDoMes(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, month: "long" }).format(d);
}

// ---------------------------------------------------------------- Funil

/**
 * cliques e cadastros do período; `pagantes` = desses cadastros, quantos estão
 * pagando hoje (coorte, igual à coluna Pagantes de Campanhas); `novosPagantes` =
 * contas cujo 1º pagamento caiu no período (podem ter se cadastrado antes).
 */
export type Funil = { cliques: number; cadastros: number; pagantes: number; novosPagantes: number };

/** Contas indicadas e o momento do 1º pagamento de cada uma (1ª comissão). */
async function primeirosPagamentos(afiliadoId: string) {
  const g = await prisma.comissao.groupBy({
    by: ["accountId"],
    where: { afiliadoId, status: { not: "CANCELADA" } },
    _min: { createdAt: true },
  });
  return new Map(g.map((x) => [x.accountId, x._min.createdAt as Date]));
}

export async function funilDoPeriodo(afiliadoId: string, de: Date, ate: Date): Promise<Funil> {
  const [cliques, cadastros, primeiros] = await Promise.all([
    prisma.afiliadoClique.count({ where: { afiliadoId, criadoEm: { gte: de, lt: ate } } }),
    prisma.afiliadoIndicacao.findMany({
      where: { afiliadoId, criadoEm: { gte: de, lt: ate } },
      select: { account: { select: { status: true } } },
    }),
    primeirosPagamentos(afiliadoId),
  ]);
  let novosPagantes = 0;
  for (const em of primeiros.values()) if (em >= de && em < ate) novosPagantes += 1;
  const pagantes = cadastros.filter((c) => c.account.status === "ATIVO").length;
  return { cliques, cadastros: cadastros.length, pagantes, novosPagantes };
}

// ---------------------------------------------------------------- Dinheiro

export async function ganhosEntre(afiliadoId: string, de: Date, ate: Date) {
  const r = await prisma.comissao.aggregate({
    where: { afiliadoId, status: { not: "CANCELADA" }, createdAt: { gte: de, lt: ate } },
    _sum: { valorComissao: true },
  });
  return Number(r._sum.valorComissao ?? 0);
}

export async function ganhosPorOrigem(afiliadoId: string, de?: Date, ate?: Date) {
  const g = await prisma.comissao.groupBy({
    by: ["tipoOrigem"],
    where: { afiliadoId, status: { not: "CANCELADA" }, ...(de && ate ? { createdAt: { gte: de, lt: ate } } : {}) },
    _sum: { valorComissao: true },
  });
  const r = { NICHO: 0, FERRAMENTA: 0, SERVICO: 0 };
  for (const x of g) if (x.tipoOrigem in r) r[x.tipoOrigem as keyof typeof r] = Number(x._sum.valorComissao ?? 0);
  return r;
}

// ---------------------------------------------------------------- Série diária

export type PontoDia = { dia: string; rotulo: string; cliques: number; cadastros: number; pagantes: number };

export async function serieDiaria(afiliadoId: string, de: Date, ate: Date): Promise<PontoDia[]> {
  const [cliques, cadastros, primeiros] = await Promise.all([
    prisma.afiliadoClique.findMany({ where: { afiliadoId, criadoEm: { gte: de, lt: ate } }, select: { criadoEm: true } }),
    prisma.afiliadoIndicacao.findMany({ where: { afiliadoId, criadoEm: { gte: de, lt: ate } }, select: { criadoEm: true } }),
    primeirosPagamentos(afiliadoId),
  ]);
  const dias = new Map<string, PontoDia>();
  for (let d = de; d < ate; d = somarDias(d, 1)) {
    const k = diaSP(d);
    dias.set(k, { dia: k, rotulo: formatarDia(d), cliques: 0, cadastros: 0, pagantes: 0 });
  }
  for (const c of cliques) {
    const p = dias.get(diaSP(c.criadoEm));
    if (p) p.cliques += 1;
  }
  for (const c of cadastros) {
    const p = dias.get(diaSP(c.criadoEm));
    if (p) p.cadastros += 1;
  }
  for (const em of primeiros.values()) {
    if (em < de || em >= ate) continue;
    const p = dias.get(diaSP(em));
    if (p) p.pagantes += 1;
  }
  return [...dias.values()];
}

// ---------------------------------------------------------------- Desempenho por campanha

export type Agrupamento = "sub" | "campanha" | "criativo" | "pagina";
export const AGRUPAMENTOS: Array<{ id: Agrupamento; rotulo: string; coluna: string }> = [
  { id: "sub", rotulo: "Sub", coluna: "Sub (nome da campanha)" },
  { id: "campanha", rotulo: "utm_campaign", coluna: "Campanha (utm_campaign)" },
  { id: "criativo", rotulo: "utm_content", coluna: "Criativo (utm_content)" },
  { id: "pagina", rotulo: "Página", coluna: "Página de entrada" },
];

export type LinhaCampanha = {
  chave: string | null;
  cliques: number;
  cadastros: number;
  emTeste: number;
  pagantes: number;
  cancelados: number;
  vencidos: number;
  comissao: number;
};

const CAMPO_CLIQUE = { sub: "sub", campanha: "utmCampaign", criativo: "utmContent", pagina: "destino" } as const;
const CAMPO_INDICACAO = { sub: "sub", campanha: "utmCampaign", criativo: "utmContent", pagina: "paginaEntrada" } as const;

/**
 * Coorte do período por grupo: cliques do período e, dos cadastros do
 * período, em teste / pagando / cancelados / teste vencido e a comissão que
 * essas contas já geraram (até hoje).
 */
export async function desempenhoPorGrupo(afiliadoId: string, de: Date, ate: Date, por: Agrupamento, agora = new Date()): Promise<LinhaCampanha[]> {
  const campoClique = CAMPO_CLIQUE[por];
  const campoInd = CAMPO_INDICACAO[por];
  const [cliques, indicacoes] = await Promise.all([
    prisma.afiliadoClique.groupBy({
      by: [campoClique],
      where: { afiliadoId, criadoEm: { gte: de, lt: ate } },
      _count: { _all: true },
    }),
    prisma.afiliadoIndicacao.findMany({
      where: { afiliadoId, criadoEm: { gte: de, lt: ate } },
      select: {
        accountId: true,
        sub: true,
        utmCampaign: true,
        utmContent: true,
        paginaEntrada: true,
        account: { select: { status: true, trialExpiraEm: true } },
      },
    }),
  ]);
  const ids = indicacoes.map((i) => i.accountId);
  const comissoes = ids.length
    ? await prisma.comissao.groupBy({
        by: ["accountId"],
        where: { afiliadoId, accountId: { in: ids }, status: { not: "CANCELADA" } },
        _sum: { valorComissao: true },
      })
    : [];
  const comissaoPorConta = new Map(comissoes.map((c) => [c.accountId, Number(c._sum.valorComissao ?? 0)]));

  const linhas = new Map<string, LinhaCampanha>();
  const linha = (chave: string | null) => {
    const k = chave ?? "\u0000";
    let l = linhas.get(k);
    if (!l) {
      l = { chave, cliques: 0, cadastros: 0, emTeste: 0, pagantes: 0, cancelados: 0, vencidos: 0, comissao: 0 };
      linhas.set(k, l);
    }
    return l;
  };
  for (const c of cliques) {
    const chave = (c as Record<string, unknown>)[campoClique] as string | null;
    linha(chave || null).cliques += c._count._all;
  }
  for (const i of indicacoes) {
    const l = linha((i[campoInd] as string | null) || null);
    l.cadastros += 1;
    l.comissao += comissaoPorConta.get(i.accountId) ?? 0;
    const st = situacaoIndicacao(i.account.status, i.account.trialExpiraEm, agora);
    if (st === "teste") l.emTeste += 1;
    else if (st === "pagante") l.pagantes += 1;
    else if (st === "cancelado") l.cancelados += 1;
    else l.vencidos += 1;
  }
  return [...linhas.values()].sort((a, b) => b.comissao - a.comissao || b.pagantes - a.pagantes || b.cadastros - a.cadastros || b.cliques - a.cliques);
}

export type Situacao = "teste" | "pagante" | "cancelado" | "vencido";

/** Em teste, pagante, cancelado ou teste vencido (trial que passou da data também é vencido). */
export function situacaoIndicacao(status: string, trialExpiraEm: Date | null, agora = new Date()): Situacao {
  if (status === "ATIVO") return "pagante";
  if (status === "CANCELADO") return "cancelado";
  if (status === "TRIAL" && (!trialExpiraEm || trialExpiraEm > agora)) return "teste";
  return "vencido";
}
