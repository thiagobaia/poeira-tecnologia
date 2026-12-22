"use client";

import { PlanosWelcomeExperience } from "@/components/tenant/planos-welcome-experience";
import type { NichoValue } from "@/lib/nicho";
import { resolveTenantHref } from "@/lib/tenant-href";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

type Props = {
  tenantSlug: string;
  nicho: NichoValue;
  basePath: string;
};

export function PacotesWelcomeClient({ nicho, basePath }: Props) {
  const router = useRouter();
  const handleCadastrar = useCallback(() => {
    router.push(resolveTenantHref(basePath, "/catalogo/pacotes/novo"));
  }, [router, basePath]);

  return <PlanosWelcomeExperience nicho={nicho} onCadastrar={handleCadastrar} />;
}
