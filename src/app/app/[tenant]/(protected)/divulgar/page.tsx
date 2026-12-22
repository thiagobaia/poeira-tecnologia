import { DivulgarView } from "@/components/tenant/divulgar/divulgar-view";
import { PageHeader } from "@/components/ui/page-header";
import { dadosAplicativoUnidade } from "@/lib/aplicativo-unidade";
import { requireTenantUser } from "@/lib/auth-guards";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { prisma } from "@/lib/prisma";
import { buildTenantOrigin } from "@/lib/tenant";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import type { Metadata } from "next";
import { headers } from "next/headers";

export const metadata: Metadata = { title: "Link e QR code" };

type DivulgarPageProps = {
  params: Promise<{ tenant: string }>;
};

/** Link e QR code: levar cliente até o site (link, story, balcão, bio, WhatsApp). */
export default async function DivulgarPage({ params }: DivulgarPageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const { nome, slug, nicho } = await dadosAplicativoUnidade(account);

  // Mesmo endereço do Meu Site: domínio próprio ativo, senão o subdomínio.
  const { unidadeId } = await resolveQueryScope(account.id);
  const dominio = unidadeId
    ? await prisma.dominioUnidade.findFirst({
        where: { unidadeId, dominioCustom: { dominioStatus: "ATIVO" } },
        select: { dominioCustom: { select: { dominio: true } } },
      })
    : null;
  const siteUrl = dominio
    ? `https://${dominio.dominioCustom.dominio}`
    : buildTenantOrigin(slug ?? tenant, headersList.get("host"));
  const v = vocabDe(nicho ?? account.nicho);

  return (
    <main>
      <PageHeader
        title="Link e QR code"
      />
      <DivulgarView
        nomeNegocio={nome}
        siteUrl={siteUrl}
        slug={slug ?? tenant}
        tenantSlug={tenant}
        cartazHref={resolveTenantHref(basePath, "/divulgar/cartaz")}
        clientes={v.clientes.toLowerCase()}
      />
    </main>
  );
}
