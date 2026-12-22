import { StaffPanelShell } from "@/components/layout/staff-panel-shell";
import type { ReactNode } from "react";

export default function FinanceiroLayout({ children }: { children: ReactNode }) {
  return (
    <StaffPanelShell cargoPermitido="FINANCEIRO">{children}</StaffPanelShell>
  );
}
