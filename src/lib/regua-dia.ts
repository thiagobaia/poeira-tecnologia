const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/** Posição (0 a 100) de um horário na régua do dia, que vai das 6h às 23h. */
export const naRegua = (h: string) => Math.min(100, Math.max(0, ((minutos(h) - 360) / (23 * 60 - 360)) * 100));
