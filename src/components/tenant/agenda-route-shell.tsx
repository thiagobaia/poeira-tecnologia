"use client";

import { AgendaView } from "@/components/tenant/agenda-view";
import { AgendaWelcomeExperience } from "@/components/tenant/agenda-welcome-experience";
import type { AgendaCalendarioConfig } from "@/lib/agenda-calendario";
import type { AgendaWelcomeState } from "@/lib/agenda-welcome-config";
import type { WhatsAppTemplatesConfig } from "@/lib/whatsapp-templates";
import type { ReactNode } from "react";

type Option = { value: string; label: string; diasTrabalho?: string[] };

type ServicoOption = {
  id: string;
  nome: string;
  duracaoMinutos: number;
  preco: string;
};

type AgendaRouteShellProps = {
  welcomeState: AgendaWelcomeState;
  basePath: string;
  tenantSlug: string;
  temProfissional: boolean;
  temServico: boolean;
  profissionais: Option[];
  servicos: ServicoOption[];
  calendarioConfig: AgendaCalendarioConfig;
  duracaoMaximaMinutos: number;
  isPetshop?: boolean;
  nicho?: string | null;
  subSegmento?: string | null;
  whatsappTemplates: WhatsAppTemplatesConfig;
  insights?: ReactNode;
  quadroReservas?: ReactNode;
};

export function AgendaRouteShell({
  welcomeState,
  basePath,
  tenantSlug,
  temProfissional,
  temServico,
  profissionais,
  servicos,
  calendarioConfig,
  duracaoMaximaMinutos,
  isPetshop = false,
  nicho,
  subSegmento,
  whatsappTemplates,
  insights,
  quadroReservas,
}: AgendaRouteShellProps) {
  if (welcomeState === "bloqueado" || welcomeState === "desbloqueado") {
    return (
      <main>
        <AgendaWelcomeExperience
          basePath={basePath}
          state={welcomeState}
          temProfissional={temProfissional}
          temServico={temServico}
          tenantSlug={tenantSlug}
          nicho={nicho}
          subSegmento={subSegmento}
        />
      </main>
    );
  }

  if (quadroReservas) {
    return (
      <main>
        <section>{quadroReservas}</section>
      </main>
    );
  }

  return (
    <main>
      <section>
        <AgendaView
          tenantSlug={tenantSlug}
          basePath={basePath}
          nicho={nicho}
          profissionais={profissionais}
          servicos={servicos}
          calendarioConfig={calendarioConfig}
          duracaoMaximaMinutos={duracaoMaximaMinutos}
          isPetshop={isPetshop}
          subSegmento={subSegmento}
          whatsappTemplates={whatsappTemplates}
          insights={insights}
        />
      </section>
    </main>
  );
}
