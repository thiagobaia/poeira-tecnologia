export function planosApiUrl(tenantSlug: string, path = "") {
  const base = `/api/tenant/planos${path}`;
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}tenant=${encodeURIComponent(tenantSlug)}`;
}

export const PLANO_CARD_COLORS = [
  "var(--primary)",
  "var(--status-confirmado)",
  "var(--status-aguardando)",
  "var(--accent)",
  "var(--status-cancelado)",
] as const;
