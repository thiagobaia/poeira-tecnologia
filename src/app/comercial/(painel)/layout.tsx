import { ComercialInsightsPanel } from "@/components/comercial/comercial-insights-panel";
import { StaffPanelShell } from "@/components/layout/staff-panel-shell";
import { requireComercialOuAdmin } from "@/lib/campanhas";
import type { ReactNode } from "react";

export default async function ComercialPainelLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireComercialOuAdmin();

  return (
    <StaffPanelShell cargoPermitido="COMERCIAL">
      <div className="relative min-h-full">
        {children}
        <ComercialInsightsPanel />
      </div>
    </StaffPanelShell>
  );
}
