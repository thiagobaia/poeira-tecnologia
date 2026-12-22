import type { CampanhaStatus } from "@/generated/prisma/client";

export const CAMPANHA_STATUS_LABELS: Record<CampanhaStatus, string> = {
  RASCUNHO: "Rascunho",
  EM_REVISAO: "Aguardando aprovação",
  APROVADA: "Aprovada",
  REVISAO_SOLICITADA: "Revisão solicitada",
  CANCELADA: "Cancelada",
};

export function campanhaEditavel(status: CampanhaStatus): boolean {
  return (
    status === "RASCUNHO" ||
    status === "EM_REVISAO" ||
    status === "REVISAO_SOLICITADA"
  );
}
