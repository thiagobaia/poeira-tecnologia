import { getCutoffClienteSumido } from "@/lib/clientes-config";
import type { ClienteSegmento } from "@/lib/clientes-segmentacao";

export type ClienteRecorrenciaStatus = "novo" | "recorrente" | "sumido";

type BadgeVariant =
  | "accent"
  | "confirmado"
  | "success"
  | "warning"
  | "neutral"
  | "cancelado"
  | "error";

export const CLIENTE_RECORRENCIA_LABELS: Record<ClienteRecorrenciaStatus, string> =
  {
    novo: "Cliente novo",
    recorrente: "Recorrente",
    sumido: "Sumido",
  };

export const CLIENTE_RECORRENCIA_VARIANT: Record<
  ClienteRecorrenciaStatus,
  BadgeVariant
> = {
  novo: "confirmado",
  recorrente: "accent",
  sumido: "warning",
};

type ClienteStatusInput = {
  totalVisitas: number;
  ultimaVisita: string | null;
};

export function resolverClienteRecorrenciaStatus(
  cliente: ClienteStatusInput,
  segmento: ClienteSegmento,
  diasSumido: number,
): ClienteRecorrenciaStatus {
  if (segmento === "sumidos") {
    return "sumido";
  }

  const cutoff = getCutoffClienteSumido(diasSumido);
  const isSumido =
    cliente.totalVisitas > 0 &&
    (!cliente.ultimaVisita || new Date(cliente.ultimaVisita) < cutoff);

  if (isSumido) {
    return "sumido";
  }

  if (cliente.totalVisitas >= 2) {
    return "recorrente";
  }

  return "novo";
}
