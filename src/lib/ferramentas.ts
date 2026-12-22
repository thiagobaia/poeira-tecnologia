import type { FerramentaDownloadItem } from "@/lib/validations/ferramenta";
import { parseDownloadsJson } from "@/lib/validations/ferramenta";

export function ferramentaEhGratuita(preco: string | number): boolean {
  const n = Number(preco);
  return Number.isFinite(n) && n <= 0;
}

export function downloadsDaFerramenta(raw: unknown): FerramentaDownloadItem[] {
  return parseDownloadsJson(raw);
}

export const COMPRA_FERRAMENTA_STATUS = [
  "PENDENTE",
  "PAGO",
  "CANCELADO",
  "REEMBOLSADO",
] as const;

export type CompraFerramentaStatus = (typeof COMPRA_FERRAMENTA_STATUS)[number];

export function statusCompraFerramentaDeMp(opts: {
  status?: string | null;
  statusDetail?: string | null;
}): CompraFerramentaStatus {
  const status = (opts.status ?? "").trim().toLowerCase();
  const detail = (opts.statusDetail ?? "").trim().toLowerCase();

  if (status === "refunded" || status === "charged_back") {
    return "REEMBOLSADO";
  }
  if (
    status === "cancelled" ||
    status === "canceled" ||
    status === "rejected"
  ) {
    return "CANCELADO";
  }
  if (status === "approved" && (detail === "accredited" || detail === "")) {
    return "PAGO";
  }
  if (status === "approved") {
    return "PAGO";
  }
  return "PENDENTE";
}

export function parseExternalRefFerramenta(
  externalRef: string | null | undefined,
): string | null {
  if (!externalRef) return null;
  const [prefix, compraId] = externalRef.split("|");
  if (prefix !== "ferramenta" || !compraId?.trim()) return null;
  return compraId.trim();
}

export function montarExternalRefFerramenta(compraId: string): string {
  return `ferramenta|${compraId}`;
}
