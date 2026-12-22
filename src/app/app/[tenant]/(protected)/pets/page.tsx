import { startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { PetsListView } from "@/components/tenant/pets/pets-list-view";
import { PetsWelcomeExperience } from "@/components/tenant/pets-welcome-experience";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireTenantUser } from "@/lib/auth-guards";
import { petTemAlertaImportante, petTemVacinaAtrasada } from "@/lib/petshop";
import { resolvePetshopUnidade } from "@/lib/petshop-scope";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

type PetsPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ q?: string }>;
};

export default async function PetsPage({ params, searchParams }: PetsPageProps) {
  const { tenant } = await params;
  const { q } = await searchParams;
  const { account } = await requireTenantUser(tenant);
  const unidade = await resolvePetshopUnidade(account.id);
  if (!unidade) notFound();

  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const busca = q?.trim() ?? "";

  const agora = new Date();
  const inicioHoje = startOfDayBR(toDateKeyBR(agora));
  const pets = await prisma.pet.findMany({
    where: { unidadeId: unidade.id },
    include: {
      cliente: { select: { nome: true } },
      vacinas: { select: { nome: true, dataAplicacao: true, proximaDose: true } },
      _count: {
        select: {
          agendamentos: {
            where: { dataHoraInicio: { gte: agora }, status: { notIn: ["CANCELADO", "FALTOU"] } },
          },
        },
      },
    },
    orderBy: { nome: "asc" },
  });

  if (pets.length === 0) {
    return (
      <main>
        <PetsWelcomeExperience basePath={basePath} />
      </main>
    );
  }

  return (
    <main>
      <section>
        <PageHeader
          title="Pets"
          actions={
            <Button
              href={resolveTenantHref(basePath, "/pets/novo")}
            >
              Novo pet
            </Button>
          }
        />

        <PetsListView
          basePath={basePath}
          busca={busca}
          pets={pets.map((pet) => ({
            id: pet.id,
            nome: pet.nome,
            raca: pet.raca,
            porte: pet.porte,
            fotoUrl: pet.fotoUrl,
            temperamento: pet.temperamento,
            temAlerta: petTemAlertaImportante(pet.alergias, pet.observacoes),
            sumido: Boolean(pet.proximoRetorno && pet.proximoRetorno < inicioHoje && pet._count.agendamentos === 0),
            tutorNome: pet.cliente.nome,
            vacinaAtrasada: petTemVacinaAtrasada(pet.vacinas),
          }))}
        />
      </section>
    </main>
  );
}
