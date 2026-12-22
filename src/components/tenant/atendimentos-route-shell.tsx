"use client";

import { AtendimentosView } from "@/components/tenant/atendimentos-view";
import { AtendimentosWelcomeExperience } from "@/components/tenant/atendimentos-welcome-experience";
import type { AtendimentosWelcomeState } from "@/lib/atendimentos-welcome-config";
import type { AtendimentosHojeResult } from "@/actions/tenant/atendimentos";
import type { ServicoOpcao } from "@/components/tenant/servicos-agendamento-selecao";

type Option = { value: string; label: string };

type AtendimentosRouteShellProps = {
  welcomeState: AtendimentosWelcomeState;
  basePath: string;
  tenantSlug: string;
  temProfissional: boolean;
  temServico: boolean;
  initialData: AtendimentosHojeResult;
  profissionais: Option[];
  servicos: ServicoOpcao[];
  duracaoMaximaMinutos: number;
  isPetshop?: boolean;
  temPlanos?: boolean;
  nicho?: string | null;
  subSegmento?: string | null;
  titulo?: string;
};

export function AtendimentosRouteShell({
  welcomeState,
  basePath,
  tenantSlug,
  temProfissional,
  temServico,
  initialData,
  profissionais,
  servicos,
  duracaoMaximaMinutos,
  isPetshop = false,
  temPlanos = false,
  nicho,
  subSegmento,
  titulo = "Atendimentos",
}: AtendimentosRouteShellProps) {
  if (welcomeState === "bloqueado" || welcomeState === "desbloqueado") {
    return (
      <main>
        <AtendimentosWelcomeExperience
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

  return (
    <main>
      <section>
          <AtendimentosView
            titulo={titulo}
            tenantSlug={tenantSlug}
            basePath={basePath}
            initialData={initialData}
            profissionais={profissionais}
            servicos={servicos}
            duracaoMaximaMinutos={duracaoMaximaMinutos}
            isPetshop={isPetshop}
            isEstetica={nicho === "ESTETICA"}
            temPlanos={temPlanos}
            nicho={nicho}
            subSegmento={subSegmento}
          />
      </section>
    </main>
  );
}
