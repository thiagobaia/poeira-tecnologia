export const TEMAS_PANEL = ["claro", "escuro", "executivo"] as const;

export type TemaPanel = (typeof TEMAS_PANEL)[number];

export const TEMA_PANEL_LABELS: Record<TemaPanel, string> = {
  claro: "Claro",
  escuro: "Escuro",
  executivo: "Executivo",
};

export function isTemaPanel(value: string | null | undefined): value is TemaPanel {
  return TEMAS_PANEL.includes(value as TemaPanel);
}

export function resolveTemaPanel(
  temaPanel: string | null | undefined,
  temaEscuro?: boolean,
): TemaPanel {
  if (isTemaPanel(temaPanel)) {
    return temaPanel;
  }

  return temaEscuro ? "escuro" : "claro";
}

export function proximoTemaPanel(atual: TemaPanel): TemaPanel {
  if (atual === "claro") return "escuro";
  if (atual === "escuro") return "executivo";
  return "claro";
}
