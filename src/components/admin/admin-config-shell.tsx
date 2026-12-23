"use client";

import { AdminAgentesTab, type ChaveAgenteTela } from "@/components/admin/admin-agentes-tab";
import { AdminAparenciaTab } from "@/components/admin/admin-aparencia-tab";
import {
  ADMIN_CONFIG_TABS_ORDER,
  type AdminConfigTab,
} from "@/components/admin/admin-config-tabs";
import {
  AdminEmailsTab,
  type EmailTemplateSalvo,
} from "@/components/admin/admin-emails-tab";
import { AdminGaleriaTab } from "@/components/admin/admin-galeria-tab";
import { AdminIaConversasTab } from "@/components/admin/admin-ia-conversas-tab";
import { AdminMinhaContaTab } from "@/components/admin/admin-minha-conta-tab";
import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { RedesSociaisForm } from "@/components/admin/redes-sociais-form";
import { SiteConfigForm } from "@/components/admin/site-config-form";
import { cn } from "@/lib/cn";
import type { GaleriaNichoFotoItem } from "@/lib/galeria-paths";
import { NICHO_OPTIONS } from "@/lib/nicho";
import type { NichoValue } from "@/lib/nicho";
import type { TemaPanel } from "@/lib/panel-theme";
import type { SiteConfigData } from "@/lib/site-config";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type PlatformConfigData = {
  diasTrial: number;
  taxaSaque: number;
  valorMinimoSaque: number;
  descontoMaximoCupom: number;
  modoManutencao: boolean;
  cadastrosAbertos: boolean;
  cadastrosAbertosNichos: boolean;
  cadastrosAbertosFerramentas: boolean;
  cadastrosAbertosServicos: boolean;
  nichosDisponiveis: string[];
};

type AdminMinhaContaUser = {
  id: string;
  nome: string;
  email: string;
  createdAt: string;
};

type AdminConfigShellProps = {
  config: PlatformConfigData;
  siteConfig: SiteConfigData;
  temaPanel: TemaPanel;
  tabInicial: AdminConfigTab;
  galeriaPorSegmento: Record<NichoValue, GaleriaNichoFotoItem[]>;
  minhaContaUser: AdminMinhaContaUser;
  emailTemplates: EmailTemplateSalvo[];
  chavesAgente: ChaveAgenteTela[];
};

function GeralTab({ config }: { config: PlatformConfigData }) {
  const [diasTrial, setDiasTrial] = useState(config.diasTrial);
  const [taxaSaque, setTaxaSaque] = useState(config.taxaSaque);
  const [valorMinimoSaque, setValorMinimoSaque] = useState(config.valorMinimoSaque);
  const [descontoMaximoCupom, setDescontoMaximoCupom] = useState(
    config.descontoMaximoCupom,
  );
  const [modoManutencao, setModoManutencao] = useState(config.modoManutencao);
  const [cadastrosAbertosNichos, setCadastrosAbertosNichos] = useState(
    config.cadastrosAbertosNichos,
  );
  const [cadastrosAbertosFerramentas, setCadastrosAbertosFerramentas] = useState(
    config.cadastrosAbertosFerramentas,
  );
  const [cadastrosAbertosServicos, setCadastrosAbertosServicos] = useState(
    config.cadastrosAbertosServicos,
  );
  const [nichosDisponiveis, setNichosDisponiveis] = useState<string[]>(
    config.nichosDisponiveis,
  );
  const [salvando, setSalvando] = useState(false);

  const inputCls =
    "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[var(--color-accent)]";

  async function salvar() {
    setSalvando(true);
    const res = await fetch("/api/admin/configuracoes/salvar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diasTrial,
        taxaSaque,
        valorMinimoSaque,
        descontoMaximoCupom,
        modoManutencao,
        cadastrosAbertosNichos,
        cadastrosAbertosFerramentas,
        cadastrosAbertosServicos,
        nichosDisponiveis,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      toast.success(data.message ?? "Configurações salvas");
    } else {
      toast.error(data.error ?? "Erro ao salvar.");
    }
    setSalvando(false);
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <AdminCard static className="space-y-4 rounded-[22px] p-6 xl:row-span-2">
        <h2 className="font-semibold text-foreground">Trial e cadastros</h2>

        <div>
          <label className="mb-1 block text-sm font-medium text-muted">
            Dias de trial
          </label>
          <input
            type="number"
            min={1}
            value={diasTrial}
            onChange={(e) => setDiasTrial(Number(e.target.value))}
            className={inputCls}
          />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3">
          <div>
            <p className="text-[15px] font-medium text-foreground">Cadastros de soluções</p>
            <p className="text-[13px] text-muted">Permite novos negócios (barbearia etc.)</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cadastrosAbertosNichos}
            onClick={() => setCadastrosAbertosNichos((v) => !v)}
            className={`relative h-6 w-11 rounded-full transition ${cadastrosAbertosNichos ? "bg-[var(--color-accent)]" : "bg-border"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition ${cadastrosAbertosNichos ? "translate-x-5" : ""}`}
            />
          </button>
        </div>

        <div className="rounded-xl border border-border bg-background px-4 py-3">
          <p className="text-[15px] font-medium text-foreground">Segmentos que você vende</p>
          <p className="mb-3 text-[13px] text-muted">
            Desmarcado some da página inicial, do cadastro, do login e do rodapé. Quem já é cliente continua usando.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {NICHO_OPTIONS.filter((n) => n.value !== "ACADEMIA").map((nicho) => {
              const checked = nichosDisponiveis.includes(nicho.value);
              return (
                <label
                  key={nicho.value}
                  className="flex min-h-11 items-center gap-2 text-[15px] text-foreground"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      if (checked && nichosDisponiveis.filter((x) => x !== "ACADEMIA").length === 1) {
                        toast.error("Deixe pelo menos um segmento marcado.");
                        return;
                      }
                      setNichosDisponiveis((atual) =>
                        checked
                          ? atual.filter((item) => item !== nicho.value)
                          : [...atual, nicho.value],
                      );
                    }}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  {nicho.label}
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3">
          <div>
            <p className="text-[15px] font-medium text-foreground">Cadastros de ferramentas</p>
            <p className="text-[13px] text-muted">Libera conta avulsa ligada a ferramentas</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cadastrosAbertosFerramentas}
            onClick={() => setCadastrosAbertosFerramentas((v) => !v)}
            className={`relative h-6 w-11 rounded-full transition ${cadastrosAbertosFerramentas ? "bg-[var(--color-accent)]" : "bg-border"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition ${cadastrosAbertosFerramentas ? "translate-x-5" : ""}`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3">
          <div>
            <p className="text-[15px] font-medium text-foreground">Cadastros de serviços</p>
            <p className="text-[13px] text-muted">Libera conta avulsa ligada a serviços</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cadastrosAbertosServicos}
            onClick={() => setCadastrosAbertosServicos((v) => !v)}
            className={`relative h-6 w-11 rounded-full transition ${cadastrosAbertosServicos ? "bg-[var(--color-accent)]" : "bg-border"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition ${cadastrosAbertosServicos ? "translate-x-5" : ""}`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3">
          <div>
            <p className="text-sm font-medium text-foreground">Modo manutenção</p>
            <p className="text-xs text-muted">
              Página de manutenção para visitantes; admin e painéis internos
              continuam acessíveis
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={modoManutencao}
            onClick={() => setModoManutencao((v) => !v)}
            className={`relative h-6 w-11 rounded-full transition ${modoManutencao ? "bg-[var(--color-warn,#b86b00)]" : "bg-border"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition ${modoManutencao ? "translate-x-5" : ""}`}
            />
          </button>
        </div>
      </AdminCard>

      <AdminCard static className="space-y-4 rounded-[22px] p-6">
        <h2 className="font-semibold text-foreground">Afiliados e cupons</h2>

        <div>
          <label className="mb-1 block text-sm font-medium text-muted">
            Taxa de saque (R$)
          </label>
          <input
            type="number"
            min={0}
            step={0.01}
            value={taxaSaque}
            onChange={(e) => setTaxaSaque(Number(e.target.value))}
            className={inputCls}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-muted">
            Valor mínimo de saque (R$)
          </label>
          <input
            type="number"
            min={0}
            step={0.01}
            value={valorMinimoSaque}
            onChange={(e) => setValorMinimoSaque(Number(e.target.value))}
            className={inputCls}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-muted">
            Desconto máximo de cupom (%)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            step={0.01}
            value={descontoMaximoCupom}
            onChange={(e) => setDescontoMaximoCupom(Number(e.target.value))}
            className={inputCls}
          />
        </div>
      </AdminCard>

      <div className="admin-cartao sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-full py-2 pl-5 pr-2 xl:col-span-2">
        <p className="hidden text-sm text-muted sm:block">As mudanças valem assim que você salvar.</p>
        <button
          type="button"
          onClick={salvar}
          disabled={salvando}
          className="ml-auto h-10 whitespace-nowrap rounded-full bg-[var(--color-accent)] px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
        >
          {salvando ? "Salvando..." : "Salvar configurações"}
        </button>
      </div>
    </div>
  );
}

export function AdminConfigShell({
  config,
  siteConfig,
  temaPanel,
  tabInicial,
  galeriaPorSegmento,
  minhaContaUser,
  emailTemplates,
  chavesAgente,
}: AdminConfigShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<AdminConfigTab>(tabInicial);

  const tabMeta = useMemo(
    () =>
      ADMIN_CONFIG_TABS_ORDER.find((t) => t.id === tab) ??
      ADMIN_CONFIG_TABS_ORDER[0],
    [tab],
  );

  function selecionar(next: AdminConfigTab) {
    setTab(next);
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.set("tab", next);
    router.replace(`/admin/configuracoes?${params.toString()}`, {
      scroll: false,
    });
  }

  return (
    <AdminPageShell
      title="Configurações"
      description="Parâmetros da plataforma, conteúdo do site público e aparência do painel."
    >
      <div className="grid items-start gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
      <nav
        aria-label="Seções de configuração"
        className="admin-bloco flex gap-1 overflow-x-auto rounded-[24px] p-2 lg:sticky lg:top-4 lg:flex-col"
      >
        {ADMIN_CONFIG_TABS_ORDER.map((meta) => {
          const active = meta.id === tab;
          const Icon = meta.Icon;
          return (
            <button
              key={meta.id}
              type="button"
              onClick={() => selecionar(meta.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-[16px] px-3 py-2.5 text-left text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40",
                active ? "admin-cartao text-foreground" : "text-muted hover:text-foreground",
              )}
            >
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", active ? "bg-[var(--accent)] text-white" : "bg-foreground/[0.05]")}>
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              {meta.label}
            </button>
          );
        })}
      </nav>

      <div className="min-w-0 space-y-4">
        <header className="px-1 pb-1">
          <h2 className="text-[22px] font-semibold tracking-tight text-foreground">
            {tabMeta.label}
          </h2>
          <p className="mt-0.5 text-sm text-muted">{tabMeta.descricao}</p>
        </header>

        {tab === "geral" ? <GeralTab config={config} /> : null}
        <div hidden={tab !== "galeria"}>
          <AdminGaleriaTab galeriaPorSegmento={galeriaPorSegmento} />
        </div>
        {tab === "site" ? (
          <div className="space-y-4">
            <RedesSociaisForm redes={siteConfig.redesSociais} />
            <SiteConfigForm config={siteConfig} />
          </div>
        ) : null}
        {tab === "emails" ? <AdminEmailsTab templates={emailTemplates} /> : null}
        {tab === "aparencia" ? (
          <AdminAparenciaTab temaPanel={temaPanel} />
        ) : null}
        {tab === "ia-conversas" ? <AdminIaConversasTab /> : null}
        {tab === "agentes" ? <AdminAgentesTab chaves={chavesAgente} /> : null}
        {tab === "minha-conta" ? (
          <AdminMinhaContaTab user={minhaContaUser} />
        ) : null}
      </div>
      </div>

    </AdminPageShell>
  );
}
