import type { CargoPlataforma, ChamadoAreaDestino } from "@/generated/prisma/client";
import { AREA_CHAMADO_LABEL } from "@/lib/chamados-ui";

const AREAS_OPERACIONAIS: ChamadoAreaDestino[] = [
  "SUPORTE",
  "COMERCIAL",
  "FINANCEIRO",
  "MARKETING",
  "TECNICO",
];

/** Mapeia cargo do profissional → área de destino correspondente. */
export function areaDoCargo(cargo: CargoPlataforma): ChamadoAreaDestino | null {
  if (cargo === "ADMIN") return "ADMIN";
  if (AREAS_OPERACIONAIS.includes(cargo as ChamadoAreaDestino)) {
    return cargo as ChamadoAreaDestino;
  }
  return null;
}

/**
 * Áreas para as quais o profissional pode ABRIR chamado:
 * todas as operacionais exceto a própria + Admin.
 */
export function areasParaAbrirChamado(
  cargo: CargoPlataforma,
): { value: ChamadoAreaDestino; label: string }[] {
  const propria = areaDoCargo(cargo);
  const opcoes: { value: ChamadoAreaDestino; label: string }[] = [];

  for (const area of AREAS_OPERACIONAIS) {
    if (area === propria) continue;
    opcoes.push({ value: area, label: AREA_CHAMADO_LABEL[area] ?? area });
  }

  // Admin sempre disponível (exceto se o próprio cargo já for ADMIN sem fila própria
  // — profissionais ADMIN usam o painel /gestao; SUPER_ADMIN usa /admin).
  if (cargo !== "ADMIN") {
    opcoes.push({ value: "ADMIN", label: "Admin" });
  }

  return opcoes;
}

export function podeAbrirParaArea(
  cargo: CargoPlataforma,
  areaDestino: ChamadoAreaDestino,
): boolean {
  return areasParaAbrirChamado(cargo).some((a) => a.value === areaDestino);
}
