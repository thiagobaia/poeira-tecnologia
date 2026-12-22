import { CampanhasLista } from "@/components/comercial/campanhas-lista";
import type { CampanhaStatus } from "@/generated/prisma/client";
import { requireComercialOuAdmin } from "@/lib/campanhas";
import { prisma } from "@/lib/prisma";

const STATUS_VALIDOS: CampanhaStatus[] = [
  "RASCUNHO",
  "EM_REVISAO",
  "APROVADA",
  "REVISAO_SOLICITADA",
  "CANCELADA",
];

type PageProps = {
  searchParams: Promise<{ status?: string }>;
};

export default async function ComercialCampanhasPage({
  searchParams,
}: PageProps) {
  const sessao = await requireComercialOuAdmin();
  const params = await searchParams;
  const statusFiltro =
    params.status && STATUS_VALIDOS.includes(params.status as CampanhaStatus)
      ? (params.status as CampanhaStatus)
      : null;

  const whereVisibilidade = sessao.isSuperAdmin
    ? {}
    : {
        OR: [
          { criadaPor: sessao.profissionalId },
          { status: "APROVADA" as const },
        ],
      };

  const campanhas = await prisma.campanha.findMany({
    where: {
      ...whereVisibilidade,
      ...(statusFiltro ? { status: statusFiltro } : {}),
    },
    orderBy: { atualizadaEm: "desc" },
    include: { _count: { select: { alvos: true } } },
  });

  return (
    <CampanhasLista
      statusFiltro={statusFiltro}
      campanhas={campanhas.map((c) => ({
        id: c.id,
        nome: c.nome,
        status: c.status,
        inicioEm: c.inicioEm,
        fimEm: c.fimEm,
        criadaEm: c.criadaEm,
        alvosCount: c._count.alvos,
      }))}
    />
  );
}
