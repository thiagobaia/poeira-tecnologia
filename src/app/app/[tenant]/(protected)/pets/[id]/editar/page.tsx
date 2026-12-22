import { PetForm } from "@/components/tenant/pets/pet-form";
import { PageHeader } from "@/components/ui/page-header";
import { requireTenantUser } from "@/lib/auth-guards";
import { resolvePetshopUnidade } from "@/lib/petshop-scope";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

type EditarPetPageProps = {
  params: Promise<{ tenant: string; id: string }>;
};

export default async function EditarPetPage({ params }: EditarPetPageProps) {
  const { tenant, id } = await params;
  const { account } = await requireTenantUser(tenant);
  const unidade = await resolvePetshopUnidade(account.id);
  if (!unidade) notFound();

  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const pet = await prisma.pet.findFirst({
    where: { id, unidadeId: unidade.id },
    include: {
      cliente: { select: { id: true, nome: true, telefone: true } },
    },
  });

  if (!pet) notFound();

  return (
    <main>
      <PageHeader
        voltar={{ href: resolveTenantHref(basePath, `/pets/${pet.id}`), label: "Voltar para a ficha" }}
        title={`Editar ${pet.nome}`}
      />
      <div>
        <PetForm
          tenantSlug={tenant}
          basePath={basePath}
          mode="edit"
          showDelete
          tutorInicial={{
            id: pet.cliente.id,
            nome: pet.cliente.nome,
            telefone: pet.cliente.telefone,
          }}
          pet={{
            id: pet.id,
            clienteId: pet.clienteId,
            tutorNome: pet.cliente.nome,
            nome: pet.nome,
            raca: pet.raca,
            porte: pet.porte,
            peso: pet.peso,
            nascimento: pet.nascimento,
            sexo: pet.sexo,
            temperamento: pet.temperamento,
            alergias: pet.alergias,
            observacoes: pet.observacoes,
            fotoUrl: pet.fotoUrl,
          }}
        />
      </div>
    </main>
  );
}
