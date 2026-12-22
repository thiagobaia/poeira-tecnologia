"use client";

import { ProdutosWelcomeExperience } from "@/components/tenant/produtos-welcome-experience";
import type { NichoValue } from "@/lib/nicho";
import { resolveTenantHref } from "@/lib/tenant-href";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

type Props = {
  tenantSlug: string;
  nicho: NichoValue;
  basePath: string;
};

export function ProdutosWelcomeClient({ nicho, basePath }: Props) {
  const router = useRouter();
  const handleCadastrar = useCallback(() => {
    router.push(resolveTenantHref(basePath, "/catalogo/produtos/novo"));
  }, [router, basePath]);

  return (
    <ProdutosWelcomeExperience nicho={nicho} onCadastrar={handleCadastrar} />
  );
}
