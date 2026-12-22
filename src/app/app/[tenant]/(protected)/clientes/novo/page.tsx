import { ClienteForm } from "@/components/tenant/cliente-form";
import { PageHeader } from "@/components/ui/page-header";
import { requireTenantUser } from "@/lib/auth-guards";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getUnidadeNichoContext } from "@/lib/unidade-scope";
import { headers } from "next/headers";

type NovoClientePageProps = {
  params: Promise<{ tenant: string }>;
};

export default async function NovoClientePage({ params }: NovoClientePageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const nichoContext = await getUnidadeNichoContext(account.id);
  const v = vocabDe(nichoContext.nicho ?? account.nicho, nichoContext.subSegmento);

  return (
    <main>
      <PageHeader
        voltar={{ href: resolveTenantHref(basePath, "/clientes"), label: `Voltar para ${v.clientes.toLowerCase()}` }}
        title={v.novoCliente}
      />
      <div>
        <ClienteForm
          tenantSlug={tenant}
          basePath={basePath}
          mode="create"
          nicho={nichoContext.nicho ?? account.nicho}
          subSegmento={nichoContext.subSegmento}
        />
      </div>
    </main>
  );
}
