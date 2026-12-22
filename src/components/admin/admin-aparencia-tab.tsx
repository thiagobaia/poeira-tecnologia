"use client";

import { AdminCard } from "@/components/admin/admin-page-shell";
import { alternarTemaPanelStaff } from "@/actions/staff-preferencias";
import { cn } from "@/lib/cn";
import {
  TEMA_PANEL_LABELS,
  TEMAS_PANEL,
  type TemaPanel,
} from "@/lib/panel-theme";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

type AdminAparenciaTabProps = {
  temaPanel: TemaPanel;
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
  const adminRoot = document.querySelector<HTMLElement>(".admin-panel-root");
  if (adminRoot) adminRoot.dataset.theme = tema;
}

export function AdminAparenciaTab({ temaPanel }: AdminAparenciaTabProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tema, setTema] = useOptimistic(temaPanel);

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

  return (
    <div className="max-w-2xl space-y-4">
      <AdminCard static className="space-y-4 p-6">
        <div>
          <h2 className="font-semibold text-foreground">Tema do admin</h2>
          <p className="mt-1 text-sm text-muted">
            Escolha a paleta base do painel. A aplicação é imediata e sincroniza
            com o atalho no topo.
          </p>
        </div>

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
                name="tema-admin"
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
      </AdminCard>
    </div>
  );
}
