"use client";

import { useCopiarLink } from "@/components/tenant/divulgar/divulgar-view";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Copy } from "lucide-react";
import Link from "next/link";

/**
 * "Seu link" do Dashboard: o endereço, copiar, e o caminho pras outras formas
 * de divulgar (/divulgar).
 */
export function DivulgarSite({
  siteUrl,
  divulgarHref,
  tenantSlug,
}: {
  siteUrl: string;
  divulgarHref: string;
  tenantSlug?: string;
}) {
  const { copiado, copiar } = useCopiarLink(siteUrl, tenantSlug);
  const host = siteUrl.replace(/^https?:\/\//, "");

  return (
    <Panel title="Seu link">
      <a
        href={siteUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block text-lg font-bold text-foreground [overflow-wrap:anywhere] hover:underline"
      >
        {host}
      </a>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={copiar} className="gap-2">
          <Copy className="size-4" aria-hidden />
          {copiado ? "Copiado" : "Copiar link"}
        </Button>
        <Link
          href={divulgarHref}
          className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
        >
          Mais formas de divulgar
        </Link>
      </div>
    </Panel>
  );
}
