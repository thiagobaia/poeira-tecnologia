import { StaffPanelShell } from "@/components/layout/staff-panel-shell";
import type { ReactNode } from "react";

export default function GestaoLayout({ children }: { children: ReactNode }) {
  return <StaffPanelShell cargoPermitido="ADMIN">{children}</StaffPanelShell>;
}
