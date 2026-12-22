"use client";

import {
  FinanceiroTabs,
  type FinanceiroTab,
} from "@/components/tenant/financeiro-tabs";
import { FinanceiroView } from "@/components/tenant/financeiro-view";
import { FinanceiroWelcomeExperience } from "@/components/tenant/financeiro-welcome-experience";
import type { FinanceiroWelcomeState } from "@/lib/financeiro-welcome-config";

type FinanceiroRouteShellProps = {
  welcomeState: FinanceiroWelcomeState;
  tenantSlug: string;
  profissionais: Array<{ value: string; label: string }>;
  nicho?: string | null;
  /** Base path do tenant (para os links das abas). */
  basePath?: string;
  /** Tab atualmente selecionada (Resumo ou Movimentações — Relatórios é tratado no page.tsx). */
  tabAtiva?: FinanceiroTab;
};

export function FinanceiroRouteShell({
  welcomeState,
  tenantSlug,
  profissionais,
  nicho,
  basePath,
  tabAtiva,
}: FinanceiroRouteShellProps) {
  if (welcomeState === "bloqueado" || welcomeState === "transicao") {
    return (
      <main>
        <FinanceiroWelcomeExperience
          state={welcomeState}
          tenantSlug={tenantSlug}
        />
      </main>
    );
  }

  return (
    <main>
      <section>
        <FinanceiroView
          tenantSlug={tenantSlug}
          profissionais={profissionais}
          nicho={nicho}
          secao={tabAtiva === "movimentacoes" ? "movimentacoes" : "resumo"}
          abas={
            basePath && tabAtiva ? (
              <FinanceiroTabs basePath={basePath} tabAtiva={tabAtiva} />
            ) : null
          }
        />
      </section>
    </main>
  );
}
