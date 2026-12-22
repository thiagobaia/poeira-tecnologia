/** Fuso usado no painel (dashboard e tenant) para saudação e ícone dia/noite. */
export const PAINEL_TIMEZONE = "America/Sao_Paulo";

/**
 * Hora local (0–23) em `America/Sao_Paulo`.
 * Usa `hourCycle: "h23"` para evitar "24" à meia-noite em alguns engines.
 */
export function getHoraLocalPainel(date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    hourCycle: "h23",
    timeZone: PAINEL_TIMEZONE,
  }).formatToParts(date);

  const raw = parts.find((part) => part.type === "hour")?.value ?? "0";
  const hora = Number.parseInt(raw, 10);
  if (!Number.isFinite(hora)) return 0;
  // Alguns engines ainda reportam 24 à meia-noite.
  return hora === 24 ? 0 : hora;
}

/**
 * Dia civil para o ícone do clima: 06h–17h59 = dia, resto = noite.
 * Independente do `is_day` da API (que fica stale no cache de 3h).
 */
export function isDiaPorHorarioLocal(date = new Date()): boolean {
  const hora = getHoraLocalPainel(date);
  return hora >= 6 && hora < 18;
}

export function getSaudacaoPorHorario(date = new Date()): string {
  const hora = getHoraLocalPainel(date);

  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}
