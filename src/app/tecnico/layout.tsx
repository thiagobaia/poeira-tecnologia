import { StaffPanelShell } from "@/components/layout/staff-panel-shell";
import type { ReactNode } from "react";

export default function TecnicoLayout({ children }: { children: ReactNode }) {
  return <StaffPanelShell cargoPermitido="TECNICO">{children}</StaffPanelShell>;
}
