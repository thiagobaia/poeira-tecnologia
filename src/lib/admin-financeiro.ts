import { PaymentAttemptStatus, SubscriptionStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  endOfMonth,
  getMesAtualRange,
  getUltimosMeses,
  startOfMonth,
} from "@/lib/financeiro-periodo";

export const TRANSACAO_TIPOS = ["NICHO", "FERRAMENTA", "SERVICO"] as const;
export type TransacaoTipo = (typeof TRANSACAO_TIPOS)[number];

export const TRANSACAO_STATUS_UI = [
  "pago",
  "pendente",
  "recusado",
  "reembolsado",
] as const;
export type TransacaoStatusUi = (typeof TRANSACAO_STATUS_UI)[number];

export function isTransacaoTipo(value: string | undefined): value is TransacaoTipo {
  return TRANSACAO_TIPOS.includes(value as TransacaoTipo);
}

export function isTransacaoStatusUi(
  value: string | undefined,
): value is TransacaoStatusUi {
  return TRANSACAO_STATUS_UI.includes(value as TransacaoStatusUi);
}

export function statusUiDePaymentAttempt(
  status: PaymentAttemptStatus,
  mpStatus: string | null,
): TransacaoStatusUi {
  const mp = (mpStatus ?? "").toLowerCase();
  if (mp === "refunded" || mp === "charged_back") return "reembolsado";
  if (status === PaymentAttemptStatus.ACREDITADO) return "pago";
  if (status === PaymentAttemptStatus.PENDENTE) return "pendente";
  return "recusado";
}

export function statusUiDeFerramenta(status: string): TransacaoStatusUi {
  if (status === "PAGO") return "pago";
  if (status === "PENDENTE") return "pendente";
  if (status === "REEMBOLSADO") return "reembolsado";
  return "recusado";
}

export function statusUiDeContrato(status: string): TransacaoStatusUi {
  if (status === "ATIVO" || status === "CONCLUIDO") return "pago";
  if (status === "NEGOCIACAO") return "pendente";
  return "recusado";
}

export function metodoNormalizado(metodo: string | null | undefined): "PIX" | "CARTAO" | "OUTRO" {
  const m = (metodo ?? "").toUpperCase();
  if (m === "PIX") return "PIX";
  if (m === "CARTAO" || m === "CREDIT_CARD" || m === "DEBIT_CARD") return "CARTAO";
  return "OUTRO";
}

export type TransacaoAdmin = {
  id: string;
  data: string;
  accountId: string;
  clienteNome: string;
  clienteEmail: string;
  tipo: TransacaoTipo;
  descricao: string;
  valor: string;
  metodo: "PIX" | "CARTAO" | "OUTRO";
  status: TransacaoStatusUi;
  mpId: string | null;
  notaId: string | null;
  notaArquivo: string | null;
};

export type FiltrosTransacao = {
  inicio: Date;
  fim: Date;
  tipo?: TransacaoTipo;
  status?: TransacaoStatusUi;
  metodo?: "PIX" | "CARTAO";
  page: number;
  pageSize: number;
};

function toNumber(valor: { toString(): string } | number | null | undefined): number {
  if (valor == null) return 0;
  return Number(valor);
}

export async function carregarDashboardFinanceiroAdmin() {
  const mes = getMesAtualRange();
  const mesesChart = getUltimosMeses(12);
  const agora = new Date();

  const [
    mrrAgg,
    attemptsMes,
    ferramentasMes,
    contratosMes,
    churnMes,
    trialsAtivos,
    pagantesAtivos,
    conversoesMes,
  ] = await Promise.all([
    prisma.subscription.aggregate({
      where: {
        status: SubscriptionStatus.ATIVA,
        // Excluir assinaturas em cortesia (não geram receita neste mês)
        OR: [{ cortesiaAte: null }, { cortesiaAte: { lte: agora } }],
      },
      _sum: { precoPagoNoMomento: true },
    }),
    prisma.paymentAttempt.findMany({
      where: { criadaEm: { gte: mes.inicio, lte: mes.fim } },
      select: {
        status: true,
        mpStatus: true,
        valor: true,
        subscription: { select: { accountId: true } },
      },
    }),
    prisma.compraFerramenta.findMany({
      where: { criadoEm: { gte: mes.inicio, lte: mes.fim } },
      select: { status: true, valorPago: true, accountId: true },
    }),
    prisma.contratoServico.findMany({
      where: { criadoEm: { gte: mes.inicio, lte: mes.fim } },
      select: { status: true, valor: true, accountId: true },
    }),
    prisma.subscription.count({
      where: {
        status: SubscriptionStatus.CANCELADA,
        canceladaEm: { gte: mes.inicio, lte: mes.fim },
      },
    }),
    prisma.account.count({ where: { isDemo: false, status: "TRIAL" } }),
    prisma.account.count({
      where: {
        isDemo: false,
        status: "ATIVO",
        subscriptions: {
          some: {
            paymentAttempts: { some: { status: PaymentAttemptStatus.ACREDITADO } },
          },
        },
      },
    }),
    prisma.paymentAttempt.count({
      where: {
        status: PaymentAttemptStatus.ACREDITADO,
        motivo: "ASSINATURA",
        criadaEm: { gte: mes.inicio, lte: mes.fim },
      },
    }),
  ]);

  const receitaNicho = attemptsMes
    .filter((a) => statusUiDePaymentAttempt(a.status, a.mpStatus) === "pago")
    .reduce((acc, a) => acc + toNumber(a.valor), 0);
  const receitaFerramentas = ferramentasMes
    .filter((c) => statusUiDeFerramenta(c.status) === "pago")
    .reduce((acc, c) => acc + toNumber(c.valorPago), 0);
  const receitaServicos = contratosMes
    .filter((c) => statusUiDeContrato(c.status) === "pago")
    .reduce((acc, c) => acc + toNumber(c.valor), 0);

  const receitaMes = receitaNicho + receitaFerramentas + receitaServicos;
  const pagantesMes = new Set<string>();
  for (const a of attemptsMes) {
    if (statusUiDePaymentAttempt(a.status, a.mpStatus) === "pago") {
      pagantesMes.add(a.subscription.accountId);
    }
  }
  for (const c of ferramentasMes) {
    if (statusUiDeFerramenta(c.status) === "pago") pagantesMes.add(c.accountId);
  }
  for (const c of contratosMes) {
    if (statusUiDeContrato(c.status) === "pago") pagantesMes.add(c.accountId);
  }

  const ticketMedio =
    pagantesMes.size > 0 ? receitaMes / pagantesMes.size : 0;

  const denominadorConversao = pagantesAtivos + trialsAtivos;
  const taxaConversao =
    denominadorConversao > 0 ? (pagantesAtivos / denominadorConversao) * 100 : 0;

  const grafico = await Promise.all(
    mesesChart.map(async (m) => {
      const inicio = startOfMonth(m.year, m.month);
      const fim = endOfMonth(m.year, m.month);
      const [atts, ferr, serv] = await Promise.all([
        prisma.paymentAttempt.findMany({
          where: {
            criadaEm: { gte: inicio, lte: fim },
            status: PaymentAttemptStatus.ACREDITADO,
          },
          select: { valor: true },
        }),
        prisma.compraFerramenta.findMany({
          where: { criadoEm: { gte: inicio, lte: fim }, status: "PAGO" },
          select: { valorPago: true },
        }),
        prisma.contratoServico.findMany({
          where: {
            criadoEm: { gte: inicio, lte: fim },
            status: { in: ["ATIVO", "CONCLUIDO"] },
          },
          select: { valor: true },
        }),
      ]);
      const receita =
        atts.reduce((acc, a) => acc + toNumber(a.valor), 0) +
        ferr.reduce((acc, a) => acc + toNumber(a.valorPago), 0) +
        serv.reduce((acc, a) => acc + toNumber(a.valor), 0);
      return { mes: m.label, receita };
    }),
  );

  return {
    mrr: toNumber(mrrAgg._sum.precoPagoNoMomento),
    receitaMes,
    receitaNicho,
    receitaFerramentas,
    receitaServicos,
    ticketMedio,
    churnMes,
    taxaConversao,
    conversoesMes,
    trialsAtivos,
    pagantesAtivos,
    grafico,
    mesLabel: mes.label,
  };
}

export async function listarTransacoesAdmin(
  filtros: FiltrosTransacao,
): Promise<{ itens: TransacaoAdmin[]; total: number }> {
  const dateFilter = { gte: filtros.inicio, lte: filtros.fim };
  const incluirNicho = !filtros.tipo || filtros.tipo === "NICHO";
  const incluirFerramenta = !filtros.tipo || filtros.tipo === "FERRAMENTA";
  const incluirServico = !filtros.tipo || filtros.tipo === "SERVICO";

  const [attempts, compras, contratos, notas] = await Promise.all([
    incluirNicho
      ? prisma.paymentAttempt.findMany({
          where: { criadaEm: dateFilter },
          select: {
            id: true,
            criadaEm: true,
            valor: true,
            metodoPagamento: true,
            status: true,
            mpStatus: true,
            mpPaymentId: true,
            subscription: {
              select: {
                accountId: true,
                plan: { select: { nome: true } },
                account: { select: { nome: true, email: true } },
              },
            },
          },
          orderBy: { criadaEm: "desc" },
        })
      : Promise.resolve([]),
    incluirFerramenta
      ? prisma.compraFerramenta.findMany({
          where: { criadoEm: dateFilter },
          select: {
            id: true,
            criadoEm: true,
            valorPago: true,
            metodoPagamento: true,
            status: true,
            mpPaymentId: true,
            accountId: true,
            account: { select: { nome: true, email: true } },
            ferramenta: { select: { nome: true } },
          },
          orderBy: { criadoEm: "desc" },
        })
      : Promise.resolve([]),
    incluirServico
      ? prisma.contratoServico.findMany({
          where: { criadoEm: dateFilter },
          select: {
            id: true,
            criadoEm: true,
            valor: true,
            status: true,
            mpPaymentId: true,
            accountId: true,
            account: { select: { nome: true, email: true } },
            servico: { select: { nome: true } },
          },
          orderBy: { criadoEm: "desc" },
        })
      : Promise.resolve([]),
    prisma.notaFiscal.findMany({
      select: {
        id: true,
        transacaoTipo: true,
        transacaoId: true,
        arquivo: true,
      },
    }),
  ]);

  const notaPorChave = new Map(
    notas.map((n) => [`${n.transacaoTipo}:${n.transacaoId}`, n]),
  );

  const itens: TransacaoAdmin[] = [];

  for (const a of attempts) {
    const status = statusUiDePaymentAttempt(a.status, a.mpStatus);
    const metodo = metodoNormalizado(a.metodoPagamento);
    if (filtros.status && status !== filtros.status) continue;
    if (filtros.metodo && metodo !== filtros.metodo) continue;
    const nota = notaPorChave.get(`SUBSCRIPTION:${a.id}`);
    itens.push({
      id: a.id,
      data: a.criadaEm.toISOString(),
      accountId: a.subscription.accountId,
      clienteNome: a.subscription.account.nome,
      clienteEmail: a.subscription.account.email,
      tipo: "NICHO",
      descricao: a.subscription.plan.nome,
      valor: a.valor.toString(),
      metodo,
      status,
      mpId: a.mpPaymentId,
      notaId: nota?.id ?? null,
      notaArquivo: nota?.arquivo ?? null,
    });
  }

  for (const c of compras) {
    const status = statusUiDeFerramenta(c.status);
    const metodo = metodoNormalizado(c.metodoPagamento);
    if (filtros.status && status !== filtros.status) continue;
    if (filtros.metodo && metodo !== filtros.metodo) continue;
    const nota = notaPorChave.get(`FERRAMENTA:${c.id}`);
    itens.push({
      id: c.id,
      data: c.criadoEm.toISOString(),
      accountId: c.accountId,
      clienteNome: c.account.nome,
      clienteEmail: c.account.email,
      tipo: "FERRAMENTA",
      descricao: c.ferramenta.nome,
      valor: c.valorPago.toString(),
      metodo,
      status,
      mpId: c.mpPaymentId,
      notaId: nota?.id ?? null,
      notaArquivo: nota?.arquivo ?? null,
    });
  }

  for (const c of contratos) {
    const status = statusUiDeContrato(c.status);
    if (filtros.status && status !== filtros.status) continue;
    if (filtros.metodo) continue;
    const nota = notaPorChave.get(`SERVICO:${c.id}`);
    itens.push({
      id: c.id,
      data: c.criadoEm.toISOString(),
      accountId: c.accountId,
      clienteNome: c.account.nome,
      clienteEmail: c.account.email,
      tipo: "SERVICO",
      descricao: c.servico.nome,
      valor: c.valor?.toString() ?? "0",
      metodo: "OUTRO",
      status,
      mpId: c.mpPaymentId,
      notaId: nota?.id ?? null,
      notaArquivo: nota?.arquivo ?? null,
    });
  }

  itens.sort((a, b) => (a.data < b.data ? 1 : -1));
  const total = itens.length;
  const start = (filtros.page - 1) * filtros.pageSize;
  return { itens: itens.slice(start, start + filtros.pageSize), total };
}

export type RenovacaoAdmin = {
  id: string;
  accountId: string;
  clienteNome: string;
  clienteEmail: string;
  planoNome: string;
  valor: string;
  proximaCobranca: string | null;
  status: "ativa" | "pausada" | "cancelada" | "pendente" | "vencida";
  cobrancaFalhou: boolean;
};

export async function listarRenovacoesAdmin(page: number, pageSize: number) {
  const agora = new Date();
  const [total, rows] = await Promise.all([
    prisma.subscription.count(),
    prisma.subscription.findMany({
      orderBy: [{ status: "asc" }, { proximaCobranca: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        accountId: true,
        status: true,
        precoPagoNoMomento: true,
        proximaCobranca: true,
        cortesiaAte: true,
        account: { select: { nome: true, email: true } },
        plan: { select: { nome: true } },
        paymentAttempts: {
          orderBy: { criadaEm: "desc" },
          take: 1,
          select: { status: true, motivo: true },
        },
      },
    }),
  ]);

  const itens: RenovacaoAdmin[] = rows.map((s) => {
    const last = s.paymentAttempts[0];
    const cobrancaFalhou =
      last?.status === PaymentAttemptStatus.RECUSADO ||
      last?.status === PaymentAttemptStatus.EXPIRADO;
    let status: RenovacaoAdmin["status"] = "pendente";
    if (s.status === SubscriptionStatus.CANCELADA) status = "cancelada";
    else if (s.status === SubscriptionStatus.VENCIDA) status = "vencida";
    else if (s.status === SubscriptionStatus.PENDENTE) status = "pendente";
    else if (
      s.status === SubscriptionStatus.ATIVA &&
      s.cortesiaAte &&
      s.cortesiaAte.getTime() > agora.getTime()
    ) {
      status = "pausada";
    } else if (s.status === SubscriptionStatus.ATIVA) {
      status = "ativa";
    }

    return {
      id: s.id,
      accountId: s.accountId,
      clienteNome: s.account.nome,
      clienteEmail: s.account.email,
      planoNome: s.plan.nome,
      valor: s.precoPagoNoMomento.toString(),
      proximaCobranca: s.proximaCobranca?.toISOString() ?? null,
      status,
      cobrancaFalhou,
    };
  });

  return { itens, total };
}
