/**
 * Feriados nacionais brasileiros (federal).
 * Lista calculada por ano — fixos + móveis (Sexta-feira Santa e Carnaval).
 */

export type FeriadoBR = {
  dateKey: string;
  nome: string;
};

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

function toDateKey(year: number, month: number, day: number) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function addDays(year: number, month: number, day: number, offset: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + offset);
  return toDateKey(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate(),
  );
}

/** Algoritmo de Meeus/Jones/Butcher para o domingo de Páscoa (Gregoriano). */
function calcularPascoa(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

export function getFeriadosNacionaisBR(year: number): FeriadoBR[] {
  const pascoa = calcularPascoa(year);

  const fixos: FeriadoBR[] = [
    { dateKey: toDateKey(year, 1, 1), nome: "Ano Novo" },
    { dateKey: toDateKey(year, 4, 21), nome: "Tiradentes" },
    { dateKey: toDateKey(year, 5, 1), nome: "Dia do Trabalho" },
    { dateKey: toDateKey(year, 9, 7), nome: "Independência" },
    { dateKey: toDateKey(year, 10, 12), nome: "Nossa Senhora Aparecida" },
    { dateKey: toDateKey(year, 11, 2), nome: "Finados" },
    { dateKey: toDateKey(year, 11, 15), nome: "Proclamação da República" },
    { dateKey: toDateKey(year, 11, 20), nome: "Consciência Negra" },
    { dateKey: toDateKey(year, 12, 25), nome: "Natal" },
  ];

  const pascoaKey = toDateKey(year, pascoa.month, pascoa.day);
  const sextaSanta = addDays(year, pascoa.month, pascoa.day, -2);
  const carnaval = addDays(year, pascoa.month, pascoa.day, -47);

  const moveis: FeriadoBR[] = [
    { dateKey: carnaval, nome: "Carnaval" },
    { dateKey: sextaSanta, nome: "Sexta-feira Santa" },
    { dateKey: pascoaKey, nome: "Páscoa" },
  ];

  return [...fixos, ...moveis].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

export function getFeriadoPorData(dateKey: string): FeriadoBR | null {
  const year = Number(dateKey.slice(0, 4));
  return getFeriadosNacionaisBR(year).find((f) => f.dateKey === dateKey) ?? null;
}

export function getFeriadosNoMes(year: number, month: number): FeriadoBR[] {
  const prefix = `${year}-${pad(month)}`;
  return getFeriadosNacionaisBR(year).filter((f) => f.dateKey.startsWith(prefix));
}
