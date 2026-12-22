import { PetForm } from "@/components/tenant/pets/pet-form";
import { PageHeader } from "@/components/ui/page-header";
import { requireTenantUser } from "@/lib/auth-guards";
import { resolvePetshopUnidade } from "@/lib/petshop-scope";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

type NovoPetPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ clienteId?: string }>;
};

export default async function NovoPetPage({ params, searchParams }: NovoPetPageProps) {
  const { tenant } = await params;
  const { clienteId } = await searchParams;
  const { account } = await requireTenantUser(tenant);
  const unidade = await resolvePetshopUnidade(account.id);
  if (!unidade) notFound();

  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const tutor = clienteId
    ? await prisma.cliente.findFirst({
        where: {
          id: clienteId,
          accountId: account.id,
          OR: [{ unidadeId: unidade.id }, { unidadeId: null }],
        },
        select: { id: true, nome: true, telefone: true },
      })
    : null;

  return (
    <main>
      <PageHeader
        voltar={{ href: resolveTenantHref(basePath, "/pets"), label: "Voltar para pets" }}
        title="Novo pet"
      />
      <div>
        <PetForm
          tenantSlug={tenant}
          basePath={basePath}
          mode="create"
          tutorInicial={tutor}
        />
      </div>
    </main>
  );
}
