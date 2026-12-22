import { ComercialRelatorios } from "@/components/comercial/comercial-relatorios";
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

const PERIODOS: PeriodoRelatorio[] = ["7d", "30d", "90d", "custom"];

type PageProps = {
  searchParams: Promise<{
    periodo?: string;
    status?: string;
    alvoId?: string;
  }>;
};

export default async function ComercialRelatoriosPage({
  searchParams,
}: PageProps) {
  await requireComercialOuAdmin();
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

  const [data, planos] = await Promise.all([
    carregarRelatoriosComercial({ periodo, status, alvoId }),
    prisma.plan.findMany({
      where: { ativo: true, oculto: false },
      select: { id: true, nome: true },
      orderBy: { preco: "asc" },
    }),
  ]);

  return (
    <ComercialRelatorios
      data={data}
      planos={planos}
      filtros={{
        periodo,
        status: status ?? "",
        alvoId: alvoId ?? "",
      }}
    />
  );
}
