"use client";

import { PAINEL_TIMEZONE } from "@/lib/painel-greeting";
import { useSyncExternalStore } from "react";

const HORA = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: PAINEL_TIMEZONE,
});

function assinar(onChange: () => void) {
  const id = setInterval(onChange, 20_000);
  return () => clearInterval(id);
}

/** "14:20", andando sozinho. null no servidor (a hora é a de quem olha). */
export function useHoraAgora(): string | null {
  return useSyncExternalStore(assinar, () => HORA.format(new Date()), () => null);
}

export function emMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}
