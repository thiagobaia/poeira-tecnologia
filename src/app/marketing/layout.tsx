import { StaffPanelShell } from "@/components/layout/staff-panel-shell";
import type { ReactNode } from "react";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <StaffPanelShell cargoPermitido="MARKETING">{children}</StaffPanelShell>
  );
}
