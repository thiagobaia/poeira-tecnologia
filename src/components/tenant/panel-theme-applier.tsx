"use client";

import { useEffect } from "react";
import type { TemaPanel } from "@/lib/panel-theme";
import type { DensidadePainel } from "@/lib/comercial-preferencias";

type PanelThemeApplierProps = {
  temaPanel: TemaPanel;
  densidade?: DensidadePainel;
  /** Paleta do nicho no painel (hoje: "estetica"); vale também pros portais. */
  nicho?: string;
};

export function PanelThemeApplier({
  temaPanel,
  densidade,
  nicho,
}: PanelThemeApplierProps) {
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.theme = temaPanel;
    if (nicho) html.dataset.nicho = nicho;
    else delete html.dataset.nicho;
    html.classList.remove("tenant-dark");

    const staffRoot = document.querySelector<HTMLElement>(".staff-panel-root");
    if (staffRoot) {
      staffRoot.dataset.theme = temaPanel;
    }
    const adminRoot = document.querySelector<HTMLElement>(".admin-panel-root");
    if (adminRoot) {
      adminRoot.dataset.theme = temaPanel;
    }

    if (densidade) {
      html.dataset.panelDensity = densidade;
      html.dataset.density = densidade;
      if (staffRoot) {
        staffRoot.dataset.panelDensity = densidade;
        staffRoot.dataset.density = densidade;
      }
    }

    return () => {
      delete html.dataset.theme;
      delete html.dataset.nicho;
      delete html.dataset.panelDensity;
      delete html.dataset.density;
    };
  }, [temaPanel, densidade, nicho]);

  return null;
}
