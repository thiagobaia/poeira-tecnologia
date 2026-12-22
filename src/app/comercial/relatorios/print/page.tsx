import { RelatoriosComercialPrintClient } from "@/app/comercial/relatorios/print/relatorios-comercial-print-client";
import type { CampanhaStatus } from "@/generated/prisma/client";
import { requireComercialOuAdmin } from "@/lib/campanhas";
import {
  carregarRelatoriosComercial,
  type PeriodoRelatorio,
} from "@/lib/comercial-relatorios";
import { prisma } from "@/lib/prisma";

const STATUS_VALIDOS: CampanhaStatus[] = [
  "RASCUNHO",
  "EM_REVISAO",
  "APROVADA",
  "REVISAO_SOLICITADA",
  "CANCELADA",
];

const PERIODOS: PeriodoRelatorio[] = ["7d", "30d", "90d"];

type PrintPageProps = {
  searchParams: Promise<{
    periodo?: string;
    status?: string;
    alvoId?: string;
  }>;
};

export default async function ComercialRelatoriosPrintPage({
  searchParams,
}: PrintPageProps) {
  const sessao = await requireComercialOuAdmin();
  const params = await searchParams;

  const periodo: PeriodoRelatorio = PERIODOS.includes(
    params.periodo as PeriodoRelatorio,
  )
    ? (params.periodo as PeriodoRelatorio)
    : "30d";

  const status =
    params.status && STATUS_VALIDOS.includes(params.status as CampanhaStatus)
      ? (params.status as CampanhaStatus)
      : null;

  const alvoId = params.alvoId?.trim() || null;

  const [data, planosCount, ticketRecente] = await Promise.all([
    carregarRelatoriosComercial({ periodo, status, alvoId }),
    prisma.plan.count({ where: { ativo: true, oculto: false } }),
    prisma.subscription.aggregate({
      where: {
        campanhaId: { not: null },
        criadaEm: { gte: new Date(Date.now() - 90 * 24 * 3600 * 1000) },
      },
      _avg: { precoPagoNoMomento: true },
      _count: { _all: true },
    }),
  ]);

  const ticketMedio = Number(ticketRecente._avg.precoPagoNoMomento ?? 0);
  const totalConversoes = ticketRecente._count._all;

  return (
    <RelatoriosComercialPrintClient
      data={data}
      geradoPor={sessao.nome}
      planosTotalAtivos={planosCount}
      ticketMedio90d={ticketMedio}
      totalConversoes90d={totalConversoes}
    />
  );
}
