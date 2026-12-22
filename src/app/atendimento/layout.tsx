import { StaffPlataformaChat } from "@/components/staff/staff-plataforma-chat";
import { StaffPanelShell } from "@/components/layout/staff-panel-shell";
import { AvisoSuporteEquipe } from "@/components/atendimento/aviso-suporte-equipe";
import { conversasEsperandoEquipe } from "@/lib/suporte-chamados";
import type { ReactNode } from "react";

export default async function AtendimentoLayout({
  children,
}: {
  children: ReactNode;
}) {
  const totalAbertos = await conversasEsperandoEquipe("SUPORTE");

  return (
    <StaffPanelShell cargoPermitido="SUPORTE" badgePrimeiroItem={totalAbertos}>
      <div className="relative min-h-full">
        <AvisoSuporteEquipe href="/atendimento" />
        {children}
        <StaffPlataformaChat nomePainel="Suporte" />
      </div>
    </StaffPanelShell>
  );
}
