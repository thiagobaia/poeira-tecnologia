"use client";

import { ClienteAnamneseTab } from "@/components/tenant/anamnese/cliente-anamnese-tab";
import { PortfolioClienteTab } from "@/components/tenant/portfolio/portfolio-cliente-tab";
import { ClienteTermosTab } from "@/components/tenant/termos/cliente-termos-tab";
import { TenantFilterPill } from "@/components/tenant/tenant-filter-pill";
import type { ReactNode } from "react";
import { useState } from "react";

type AbaFicha = "historico" | "anamnese" | "termos" | "portfolio";

export function ClienteFichaEstetica({
  tenantSlug,
  clienteId,
  clienteNome,
  abaInicial = "historico",
  historico,
}: {
  tenantSlug: string;
  clienteId: string;
  clienteNome: string;
  abaInicial?: AbaFicha;
  historico: ReactNode;
}) {
  const [aba, setAba] = useState<AbaFicha>(abaInicial);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["historico", "Histórico"],
            ["anamnese", "Anamnese"],
            ["termos", "Termos"],
            ["portfolio", "Portfólio"],
          ] as const
        ).map(([id, label]) => (
          <TenantFilterPill
            key={id}
            active={aba === id}
            onClick={() => setAba(id)}
          >
            {label}
          </TenantFilterPill>
        ))}
      </div>

      {aba === "historico" ? historico : null}
      {aba === "anamnese" ? (
        <ClienteAnamneseTab tenantSlug={tenantSlug} clienteId={clienteId} />
      ) : null}
      {aba === "termos" ? (
        <ClienteTermosTab tenantSlug={tenantSlug} clienteId={clienteId} />
      ) : null}
      {aba === "portfolio" ? (
        <PortfolioClienteTab
          tenantSlug={tenantSlug}
          clienteId={clienteId}
          clienteNome={clienteNome}
        />
      ) : null}
    </div>
  );
}
