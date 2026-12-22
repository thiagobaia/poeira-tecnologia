import { parseDateKey, toDateKey } from "@/lib/agenda-date";

export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export function eachDateKey(startKey: string, endKey: string): string[] {
  const keys: string[] = [];
  let cursor = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  while (cursor.getTime() <= end.getTime()) {
    keys.push(toDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return keys;
}

export function occupiesDay(entradaKey: string, saidaKey: string, dayKey: string) {
  return dayKey >= entradaKey && dayKey < saidaKey;
}

export function formatarDiaColuna(dateKey: string) {
  const date = parseDateKey(dateKey);
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "numeric",
  }).format(date);
}

export function barSpan(
  days: string[],
  entradaKey: string,
  saidaKey: string,
): { start: number; span: number } | null {
  const lastOccupied = addDaysToDateKey(saidaKey, -1);
  const start = days.findIndex((day) => day >= entradaKey);
  const end = days.findIndex((day) => day >= lastOccupied);
  if (start < 0) return null;
  const endIndex = end < 0 ? days.length - 1 : end;
  if (endIndex < start) return null;
  return { start, span: endIndex - start + 1 };
}
