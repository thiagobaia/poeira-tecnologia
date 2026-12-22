import type { DiaSemana } from "@/generated/prisma/client";

export const DIAS_SEMANA = [
  "SEG",
  "TER",
  "QUA",
  "QUI",
  "SEX",
  "SAB",
  "DOM",
] as const satisfies readonly DiaSemana[];

export const DIA_SEMANA_LABELS: Record<DiaSemana, string> = {
  SEG: "Segunda-feira",
  TER: "Terça-feira",
  QUA: "Quarta-feira",
  QUI: "Quinta-feira",
  SEX: "Sexta-feira",
  SAB: "Sábado",
  DOM: "Domingo",
};
