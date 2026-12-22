import { semRecortes } from "@/lib/foto-recorte";
import { TenantLoginShell } from "@/components/tenant-login/tenant-login-shell";
import { auth } from "@/lib/auth";
import { resolveHeroPhotos } from "@/lib/hero-effects";
import { getTenantSiteConfig } from "@/lib/tenant-site-config";
import {
  getTenantPainelPath,
  resolveTenantAccount,
} from "@/lib/tenant-auth";
import { resolveDisplayUnidade } from "@/lib/unidade-scope";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type TenantLoginPageProps = {
  params: Promise<{ tenant: string }>;
};

export async function generateMetadata({
  params,
}: TenantLoginPageProps): Promise<Metadata> {
  const { tenant } = await params;
  const account = await resolveTenantAccount(tenant);
  const { nome: displayNome } = await resolveDisplayUnidade(account.id, {
    nome: account.nome,
    nicho: account.nicho,
  });

  return {
    title: `Entrar | ${displayNome}`,
    description: `Acesse o painel de ${displayNome}.`,
  };
}

export default async function TenantLoginPage({ params }: TenantLoginPageProps) {
  const { tenant } = await params;
  const account = await resolveTenantAccount(tenant);
  const { nome: displayNome } = await resolveDisplayUnidade(account.id, {
    nome: account.nome,
    nicho: account.nicho,
  });
  const session = await auth();

  if (session?.user?.accountId === account.id) {
    const headersList = await headers();
    const painelPath = getTenantPainelPath(
      tenant,
      headersList,
      headersList.get("host"),
    );
    redirect(painelPath);
  }

  const siteConfig = await getTenantSiteConfig(account.id);
  const coverPhotos = resolveHeroPhotos(
    semRecortes(siteConfig.fotosHero),
    semRecortes([siteConfig.fotoCapa ?? ""])[0] ?? null,
  );
  const coverPhoto = coverPhotos[0] ?? null;

  return (
    <TenantLoginShell
      tenantSlug={tenant}
      nome={displayNome}
      logo={siteConfig.logo}
      coverPhoto={coverPhoto}
      efeitoFotoViva={siteConfig.efeitoFotoViva}
      efeitoFotoVivaAtivo={siteConfig.efeitoFotoVivaAtivo}
      temaSlug={siteConfig.temaSlug}
      paletaSlug={siteConfig.paletaSlug}
      paletaClassico={siteConfig.paletaClassico}
      corAccent={siteConfig.corAccent}
      baseClara={siteConfig.baseClara}
    />
  );
}
