import { ClienteForm } from "@/components/tenant/cliente-form";
import { ClientePetsSection } from "@/components/tenant/pets/cliente-pets-section";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireTenantUser } from "@/lib/auth-guards";
import { petTemVacinaAtrasada } from "@/lib/petshop";
import { resolvePetshopUnidade } from "@/lib/petshop-scope";
import { prisma } from "@/lib/prisma";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getUnidadeNichoContext } from "@/lib/unidade-scope";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

type EditarClientePageProps = {
  params: Promise<{ tenant: string; id: string }>;
};

export default async function EditarClientePage({ params }: EditarClientePageProps) {
  const { tenant, id } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const nichoContext = await getUnidadeNichoContext(account.id);
  const v = vocabDe(nichoContext.nicho ?? account.nicho, nichoContext.subSegmento);

  const cliente = await prisma.cliente.findFirst({
    where: { id, accountId: account.id },
  });

  if (!cliente) {
    notFound();
  }

  const petshopUnidade = await resolvePetshopUnidade(account.id);
  const pets = petshopUnidade
    ? await prisma.pet.findMany({
        where: { clienteId: cliente.id, unidadeId: petshopUnidade.id },
        include: { vacinas: { select: { nome: true, dataAplicacao: true, proximaDose: true } } },
        orderBy: { nome: "asc" },
      })
    : [];

  return (
    <main className="space-y-6">
      {petshopUnidade ? (
        <Card>
          <ClientePetsSection
            basePath={basePath}
            clienteId={cliente.id}
            pets={pets.map((pet) => ({
              id: pet.id,
              nome: pet.nome,
              raca: pet.raca,
              porte: pet.porte,
              fotoUrl: pet.fotoUrl,
              temperamento: pet.temperamento,
              vacinaAtrasada: petTemVacinaAtrasada(pet.vacinas),
            }))}
          />
        </Card>
      ) : null}

      <PageHeader
        voltar={{ href: resolveTenantHref(basePath, "/clientes"), label: `Voltar para ${v.clientes.toLowerCase()}` }}
        title={`Editar ${v.cliente.toLowerCase()}`}
      />
      <div>
        <ClienteForm
          tenantSlug={tenant}
          basePath={basePath}
          mode="edit"
          nicho={nichoContext.nicho ?? account.nicho}
          subSegmento={nichoContext.subSegmento}
          cliente={{
            id: cliente.id,
            nome: cliente.nome,
            telefone: cliente.telefone,
            cpf: cliente.cpf,
            observacoes: cliente.observacoes,
          }}
        />
      </div>
    </main>
  );
}
