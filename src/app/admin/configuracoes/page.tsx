import { AdminConfigShell } from "@/components/admin/admin-config-shell";
import {
  ADMIN_CONFIG_TABS_ORDER,
  isAdminConfigTab,
  type AdminConfigTab,
} from "@/components/admin/admin-config-tabs";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { listarGaleriaNichoAgrupada } from "@/lib/galeria";
import { resolveTemaPanel } from "@/lib/panel-theme";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";
import { getSiteConfig } from "@/lib/site-config";
import { redirect } from "next/navigation";
import { Suspense } from "react";

type AdminConfigPageProps = {
  searchParams: Promise<{ tab?: string }>;
};

function resolverTab(raw: string | undefined): AdminConfigTab {
  if (raw && isAdminConfigTab(raw)) return raw;
  return ADMIN_CONFIG_TABS_ORDER[0].id;
}

export default async function AdminConfigPage({
  searchParams,
}: AdminConfigPageProps) {
  const session = await requireSuperAdmin();
  const { tab } = await searchParams;
  const tabInicial = resolverTab(tab);

  const [config, siteConfig, user, galeriaPorSegmento, emailTemplates, chaves] =
    await Promise.all([
    getPlatformConfig(),
    getSiteConfig(),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        nome: true,
        email: true,
        createdAt: true,
        temaPanel: true,
        temaEscuro: true,
      },
    }),
    listarGaleriaNichoAgrupada(),
    prisma.emailTemplate.findMany({
      select: {
        chave: true,
        ativo: true,
        assunto: true,
        titulo: true,
        mensagem: true,
        botaoTexto: true,
      },
    }).catch(() => []),
    prisma.chaveAgente.findMany({ orderBy: { criadoEm: "desc" } }),
  ]);

  if (!user) {
    redirect("/admin");
  }

  const temaPanel = resolveTemaPanel(user.temaPanel, user.temaEscuro);

  return (
    <Suspense fallback={null}>
      <AdminConfigShell
        config={config}
        siteConfig={siteConfig}
        temaPanel={temaPanel}
        tabInicial={tabInicial}
        galeriaPorSegmento={galeriaPorSegmento}
        emailTemplates={emailTemplates}
        chavesAgente={chaves.map((c) => ({
          id: c.id,
          nome: c.nome,
          prefixo: c.prefixo,
          escopos: c.escopos,
          perfil: c.escopo,
          ativo: c.ativo,
          ultimoUsoEm: c.ultimoUsoEm?.toISOString() ?? null,
          criadoEm: c.criadoEm.toISOString(),
        }))}
        minhaContaUser={{
          id: user.id,
          nome: user.nome,
          email: user.email,
          createdAt: user.createdAt.toISOString(),
        }}
      />
    </Suspense>
  );
}
