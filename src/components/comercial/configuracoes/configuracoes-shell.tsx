"use client";

import { AparenciaTab } from "@/components/comercial/configuracoes/aparencia-tab";
import { NotificacoesTab } from "@/components/comercial/configuracoes/notificacoes-tab";
import { PerfilTab } from "@/components/comercial/configuracoes/perfil-tab";
import { SegurancaTab } from "@/components/comercial/configuracoes/seguranca-tab";
import { SobreTab } from "@/components/comercial/configuracoes/sobre-tab";
import {
  CONFIG_TABS_ORDER,
  type ConfigTab,
} from "@/components/comercial/configuracoes/tabs";
import type { PreferenciasComercial } from "@/lib/comercial-preferencias";
import type { TemaPanel } from "@/lib/panel-theme";
import { cn } from "@/lib/cn";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

type ConfiguracoesShellProps = {
  nome: string;
  email: string;
  fotoPerfil: string | null;
  temaPanel: TemaPanel;
  preferencias: PreferenciasComercial;
  temProfissional: boolean;
  localizacao: {
    cidade: string | null;
    estado: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  versao: string;
  buildDate: string;
  tabInicial: ConfigTab;
};

/**
 * Configurações do Comercial: card-sobre-card + tabs horizontais (pills).
 * Tab ativa persistida em `?tab=`.
 */
export function ConfiguracoesShell({
  nome,
  email,
  fotoPerfil,
  temaPanel,
  preferencias,
  temProfissional,
  localizacao,
  versao,
  buildDate,
  tabInicial,
}: ConfiguracoesShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<ConfigTab>(tabInicial);

  const tabMeta = useMemo(
    () =>
      CONFIG_TABS_ORDER.find((t) => t.id === tab) ?? CONFIG_TABS_ORDER[0],
    [tab],
  );

  function selecionar(next: ConfigTab) {
    setTab(next);
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.set("tab", next);
    router.replace(`/comercial/configuracoes?${params.toString()}`, {
      scroll: false,
    });
  }

  return (
    <section className="comercial-page-card">
      <header className="mb-5">
        <p className="text-xs font-medium uppercase tracking-widest text-muted">
          Comercial
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
          Configurações
        </h1>
        <p className="mt-1.5 max-w-2xl text-[15px] text-muted">
          Perfil, segurança, notificações, aparência e informações do painel.
        </p>
      </header>

      <nav
        aria-label="Seções de configuração"
        className="mb-5 flex flex-wrap gap-1.5 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-card-elevated)] p-1.5 shadow-[0_1px_3px_rgba(0,0,0,0.08),0_4px_12px_rgba(0,0,0,0.04)]"
      >
        {CONFIG_TABS_ORDER.map((meta) => {
          const active = meta.id === tab;
          const Icon = meta.Icon;
          return (
            <button
              key={meta.id}
              type="button"
              onClick={() => selecionar(meta.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40",
                active
                  ? "bg-[var(--accent)] text-white shadow-sm"
                  : "border border-transparent text-muted hover:border-[var(--color-border-subtle)] hover:bg-[color-mix(in_srgb,var(--muted)_6%,transparent)] hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {meta.label}
            </button>
          );
        })}
      </nav>

      <div className="comercial-inner-card space-y-4 p-4 sm:p-5">
        <header className="pb-1">
          <h2 className="font-display text-xl font-semibold text-foreground">
            {tabMeta.label}
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">{tabMeta.descricao}</p>
        </header>

        {tab === "perfil" ? (
          <PerfilTab
            nome={nome}
            email={email}
            fotoPerfil={fotoPerfil}
            localizacao={localizacao}
          />
        ) : null}

        {tab === "seguranca" ? <SegurancaTab /> : null}

        {tab === "notificacoes" ? (
          <NotificacoesTab
            preferencias={preferencias}
            temProfissional={temProfissional}
          />
        ) : null}

        {tab === "aparencia" ? (
          <AparenciaTab temaPanel={temaPanel} preferencias={preferencias} />
        ) : null}

        {tab === "sobre" ? (
          <SobreTab versao={versao} buildDate={buildDate} />
        ) : null}
      </div>
    </section>
  );
}
