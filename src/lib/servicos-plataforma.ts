export const CONTRATO_SERVICO_STATUS = [
  "NEGOCIACAO",
  "ATIVO",
  "CONCLUIDO",
  "CANCELADO",
] as const;

export type ContratoServicoStatus = (typeof CONTRATO_SERVICO_STATUS)[number];

export const CONTRATO_SERVICO_TIPOS = ["AVULSO", "RECORRENTE"] as const;
export type ContratoServicoTipo = (typeof CONTRATO_SERVICO_TIPOS)[number];

export function rotuloStatusContrato(status: string): string {
  switch (status) {
    case "NEGOCIACAO":
      return "Negociação";
    case "ATIVO":
      return "Ativo";
    case "CONCLUIDO":
      return "Concluído";
    case "CANCELADO":
      return "Cancelado";
    default:
      return status;
  }
}

export function rotuloTipoContrato(tipo: string): string {
  return tipo === "RECORRENTE" ? "Recorrente" : "Avulso";
}

export function parseExternalRefServico(
  externalRef: string | null | undefined,
): string | null {
  if (!externalRef) return null;
  const [prefix, contratoId] = externalRef.split("|");
  if (prefix !== "servico" || !contratoId?.trim()) return null;
  return contratoId.trim();
}

export function montarExternalRefServico(contratoId: string): string {
  return `servico|${contratoId}`;
}

export function statusContratoDePaymentMp(opts: {
  status?: string | null;
  statusDetail?: string | null;
}): ContratoServicoStatus | "NEGOCIACAO" {
  const status = (opts.status ?? "").trim().toLowerCase();
  if (status === "refunded" || status === "charged_back" || status === "cancelled" || status === "canceled" || status === "rejected") {
    return "CANCELADO";
  }
  if (status === "approved") {
    return "ATIVO";
  }
  return "NEGOCIACAO";
}

export function statusContratoDePreapprovalMp(status?: string | null): ContratoServicoStatus | "NEGOCIACAO" {
  const s = (status ?? "").trim().toLowerCase();
  if (s === "authorized") return "ATIVO";
  if (s === "cancelled" || s === "canceled" || s === "paused") return "CANCELADO";
  return "NEGOCIACAO";
}

export type ServicoFaqItem = { pergunta: string; resposta: string };

export function parseFaqsJson(raw: unknown): ServicoFaqItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ServicoFaqItem[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const pergunta = "pergunta" in row ? String(row.pergunta ?? "").trim() : "";
    const resposta = "resposta" in row ? String(row.resposta ?? "").trim() : "";
    if (pergunta && resposta) items.push({ pergunta, resposta });
  }
  return items;
}

export function contatoWhatsappPlataforma(): string {
  return (process.env.NEXT_PUBLIC_WHATSAPP_CONTATO ?? "").replace(/\D/g, "");
}
