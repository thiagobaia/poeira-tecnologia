import { PageHeader } from "@/components/ui/page-header";
import { resolveTenantHref } from "@/lib/tenant-href";
import type { ReactNode } from "react";

export type CatalogoFormTab = "servicos" | "pacotes" | "produtos";

type CatalogoFormShellProps = {
  basePath: string;
  title: string;
  tab?: CatalogoFormTab;
  children: ReactNode;
};

export function CatalogoFormShell({
  basePath,
  title,
  tab = "servicos",
  children,
}: CatalogoFormShellProps) {
  const backHref = resolveTenantHref(
    basePath,
    tab === "pacotes" ? "/clube" : `/catalogo?tab=${tab}`,
  );

  return (
    <main>
      <PageHeader
        voltar={{
          href: backHref,
          label: `Voltar para ${tab === "pacotes" ? "o clube" : "serviços"}`,
        }}
        title={title}
      />
      {children}
    </main>
  );
}
