"use client";

import {
  alternarTemaPanelStaff,
  salvarDensidadePainelStaff,
} from "@/actions/staff-preferencias";
import {
  SettingCard,
  configInputClass,
  configLabelClass,
} from "@/components/comercial/configuracoes/setting-card";
import type {
  DensidadePainel,
  PreferenciasComercial,
} from "@/lib/comercial-preferencias";
import {
  TEMA_PANEL_LABELS,
  TEMAS_PANEL,
  type TemaPanel,
} from "@/lib/panel-theme";
import { cn } from "@/lib/cn";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

type AparenciaTabProps = {
  temaPanel: TemaPanel;
  preferencias: PreferenciasComercial;
};

const TEMA_THUMB: Record<TemaPanel, { bg: string; sidebar: string; card: string }> = {
  claro: {
    bg: "linear-gradient(135deg, #f9f8f5 0%, #ffffff 100%)",
    sidebar: "#0d0d0d",
    card: "#ffffff",
  },
  escuro: {
    bg: "linear-gradient(135deg, #0b0d10 0%, #14181c 100%)",
    sidebar: "#000000",
    card: "#1a1e22",
  },
  executivo: {
    bg: "linear-gradient(135deg, #1c1a17 0%, #2c2a27 100%)",
    sidebar: "#0f0d0a",
    card: "#26231f",
  },
};

const DENSIDADES: {
  id: DensidadePainel;
  label: string;
  descricao: string;
}[] = [
  {
    id: "compacto",
    label: "Compacto",
    descricao: "Cabe mais dado por tela.",
  },
  {
    id: "confortavel",
    label: "Confortável",
    descricao: "Padrão — equilibra respiro e densidade.",
  },
  {
    id: "espacoso",
    label: "Espaçoso",
    descricao: "Textos maiores, ideal para leitura prolongada.",
  },
];

function TemaThumb({ tema }: { tema: TemaPanel }) {
  const t = TEMA_THUMB[tema];
  return (
    <div
      className="mb-2.5 h-16 w-full overflow-hidden rounded-md border border-black/5"
      style={{ background: t.bg }}
      aria-hidden
    >
      <div className="flex h-full">
        <div className="h-full w-4" style={{ background: t.sidebar }} />
        <div className="flex-1 p-2">
          <div
            className="mb-1 h-2.5 w-10 rounded-sm"
            style={{ background: t.card }}
          />
          <div
            className="h-2 w-16 rounded-sm opacity-60"
            style={{ background: t.card }}
          />
        </div>
      </div>
    </div>
  );
}

function applyTemaToDom(tema: TemaPanel) {
  document.documentElement.dataset.theme = tema;
  const staffRoot = document.querySelector<HTMLElement>(".staff-panel-root");
  if (staffRoot) staffRoot.dataset.theme = tema;
}

function applyDensidadeToDom(densidade: DensidadePainel) {
  const html = document.documentElement;
  html.dataset.panelDensity = densidade;
  html.dataset.density = densidade;
  const staffRoot = document.querySelector<HTMLElement>(".staff-panel-root");
  if (staffRoot) {
    staffRoot.dataset.panelDensity = densidade;
    staffRoot.dataset.density = densidade;
  }
}

export function AparenciaTab({ temaPanel, preferencias }: AparenciaTabProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tema, setTema] = useOptimistic(temaPanel);
  const [densidade, setDensidade] = useOptimistic(preferencias.densidade);

  function selecionarTema(next: TemaPanel) {
    if (next === tema) return;
    startTransition(async () => {
      setTema(next);
      applyTemaToDom(next);
      const res = await alternarTemaPanelStaff(next);
      if (!res.success) {
        applyTemaToDom(temaPanel);
        toast.error(res.message || "Não foi possível salvar o tema.");
        router.refresh();
        return;
      }
      toast.success(`Tema alterado para ${TEMA_PANEL_LABELS[next]}.`);
      router.refresh();
    });
  }

  function selecionarDensidade(next: DensidadePainel) {
    if (next === densidade) return;
    startTransition(async () => {
      setDensidade(next);
      applyDensidadeToDom(next);
      const res = await salvarDensidadePainelStaff(next);
      if (!res.success) {
        applyDensidadeToDom(preferencias.densidade);
        toast.error(res.message || "Não foi possível salvar a densidade.");
        router.refresh();
        return;
      }
      const label = DENSIDADES.find((d) => d.id === next)?.label ?? next;
      toast.success(`Densidade "${label}" aplicada.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <SettingCard
        title="Tema"
        description="Escolha a paleta base do painel. A aplicação é imediata."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {TEMAS_PANEL.map((t) => (
            <label
              key={t}
              className={cn(
                "cursor-pointer rounded-xl border p-3 transition",
                tema === t
                  ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_5%,transparent)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_18%,transparent)]"
                  : "border-border hover:border-foreground/25",
                pending && "opacity-70",
              )}
            >
              <input
                type="radio"
                name="tema"
                value={t}
                checked={tema === t}
                onChange={() => selecionarTema(t)}
                disabled={pending}
                className="sr-only"
              />
              <TemaThumb tema={t} />
              <p className="text-[13px] font-medium text-foreground">
                {TEMA_PANEL_LABELS[t]}
              </p>
            </label>
          ))}
        </div>
      </SettingCard>

      <SettingCard title="Idioma" description="Idioma da interface.">
        <label className={configLabelClass} htmlFor="idioma">
          Idioma
        </label>
        <select
          id="idioma"
          name="idioma"
          value="pt-BR"
          disabled
          title="Outros idiomas em breve."
          className={cn(configInputClass, "cursor-not-allowed opacity-70")}
          onChange={() => {}}
        >
          <option value="pt-BR">Português (Brasil)</option>
        </select>
        <p className="mt-1.5 text-xs text-muted">Outros idiomas em breve.</p>
      </SettingCard>

      <SettingCard
        title="Densidade"
        description="Quantidade de respiro entre elementos. A aplicação é imediata."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {DENSIDADES.map((d) => (
            <label
              key={d.id}
              className={cn(
                "cursor-pointer rounded-xl border p-3 transition",
                densidade === d.id
                  ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_5%,transparent)]"
                  : "border-border hover:border-foreground/25",
                pending && "opacity-70",
              )}
            >
              <input
                type="radio"
                name="densidade"
                value={d.id}
                checked={densidade === d.id}
                onChange={() => selecionarDensidade(d.id)}
                disabled={pending}
                className="sr-only"
              />
              <p className="text-[13px] font-semibold text-foreground">
                {d.label}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">{d.descricao}</p>
            </label>
          ))}
        </div>
      </SettingCard>
    </div>
  );
}
