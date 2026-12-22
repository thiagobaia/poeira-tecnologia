import { AdminCampanhaDetalhe } from "@/components/admin/admin-campanha-detalhe";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminCampanhaPage({ params }: PageProps) {
  const { id } = await params;

  const campanha = await prisma.campanha.findUnique({
    where: { id },
    include: {
      alvos: true,
      eventos: { orderBy: { criadaEm: "asc" } },
    },
  });

  if (!campanha) notFound();

  const criador =
    (await prisma.profissionalPlataforma.findUnique({
      where: { id: campanha.criadaPor },
      select: { nome: true },
    })) ??
    (await prisma.user.findUnique({
      where: { id: campanha.criadaPor },
      select: { nome: true },
    }));

  const alvoIdsPlano = campanha.alvos
    .filter((a) => a.tipoAlvo === "PLANO")
    .map((a) => a.alvoId);
  const alvoIdsPacote = campanha.alvos
    .filter((a) => a.tipoAlvo === "PACOTE")
    .map((a) => a.alvoId);

  const [planos, pacotes] = await Promise.all([
    alvoIdsPlano.length
      ? prisma.plan.findMany({
          where: { id: { in: alvoIdsPlano } },
          select: { id: true, nome: true },
        })
      : Promise.resolve([]),
    alvoIdsPacote.length
      ? prisma.pacote.findMany({
          where: { id: { in: alvoIdsPacote } },
          select: { id: true, nome: true },
        })
      : Promise.resolve([]),
  ]);

  const nomes = new Map<string, string>([
    ...planos.map((p) => [p.id, p.nome] as const),
    ...pacotes.map((p) => [p.id, p.nome] as const),
  ]);

  return (
    <AdminPageShell
      title={campanha.nome}
      actions={
        <Link
          href="/admin/campanhas"
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para campanhas
        </Link>
      }
    >
      <AdminCampanhaDetalhe
        criadorNome={criador?.nome ?? campanha.criadaPor}
        eventos={campanha.eventos.map((e) => ({
          id: e.id,
          tipo: e.tipo,
          criadaEm: e.criadaEm.toISOString(),
          atorId: e.atorId,
        }))}
        campanha={{
          id: campanha.id,
          nome: campanha.nome,
          descricao: campanha.descricao,
          status: campanha.status,
          motivoRevisao: campanha.motivoRevisao,
          inicioEm: campanha.inicioEm.toISOString(),
          fimEm: campanha.fimEm.toISOString(),
          criadaEm: campanha.criadaEm.toISOString(),
          criadaPor: campanha.criadaPor,
          aprovadaPor: campanha.aprovadaPor,
          alvos: campanha.alvos.map((a) => ({
            id: a.id,
            tipoAlvo: a.tipoAlvo,
            alvoId: a.alvoId,
            tipoDesconto: a.tipoDesconto,
            valorDesconto: a.valorDesconto.toString(),
            alvoNome: nomes.get(a.alvoId) ?? a.alvoId,
          })),
        }}
      />
    </AdminPageShell>
  );
}
