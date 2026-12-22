/**
 * Estado do processo financeiro aberto — tipos e mensagens pt-BR.
 * Sem Prisma / sem HTTP — seguro em Client Components.
 */

export type EstadoProcessoAberto =
  | "pending"
  | "in_process"
  | "recycling"
  | "rejected"
  | "cancelled"
  | "approved"
  | "desconhecido";

export type AcaoProcessoAberto = "aguardar" | "atualizar" | "cancelar_tentativa";

export type ProcessoAbertoInfo = {
  estado: EstadoProcessoAberto;
  mensagem: string;
  desde: string | null;
  acoes: AcaoProcessoAberto[];
  claimId: string | null;
  preferenceId: string | null;
  paymentId: string | null;
  preapprovalId: string | null;
  subscriptionId: string | null;
};

function normalizar(s?: string | null): string {
  return (s ?? "").trim().toLowerCase();
}

/** Formata data para mensagem pt-BR (ex.: 17/07/2026, 21:30). */
export function formatarDesdePtBr(desde?: string | Date | null): string {
  if (!desde) return "";
  const d = typeof desde === "string" ? new Date(desde) : desde;
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Classifica status bruto do MP (payment / preapproval / status_detail)
 * no estado de processo aberto exposto ao cliente.
 */
export function classificarEstadoProcessoAberto(
  status?: string | null,
  statusDetail?: string | null,
): EstadoProcessoAberto {
  const s = normalizar(status);
  const detail = normalizar(statusDetail);

  if (
    s === "approved" ||
    detail === "accredited" ||
    s === "accredited"
  ) {
    return "approved";
  }

  if (
    detail === "recycling" ||
    s === "recycling" ||
    s === "waiting_for_gateway" ||
    detail === "waiting_for_gateway"
  ) {
    return "recycling";
  }

  if (
    s === "cancelled" ||
    s === "canceled" ||
    s === "finished" ||
    s === "refunded" ||
    s === "charged_back"
  ) {
    return "cancelled";
  }
  if (
    s === "rejected" ||
    detail.startsWith("cc_rejected") ||
    detail.startsWith("rejected_")
  ) {
    return "rejected";
  }

  if (
    s === "in_process" ||
    s === "pending_review_manual" ||
    detail === "pending_review_manual" ||
    detail === "pending_contingency"
  ) {
    return "in_process";
  }

  if (
    s === "pending" ||
    s === "pending_waiting_payment" ||
    s === "pending_contingency" ||
    s === "authorized" ||
    !s
  ) {
    return "pending";
  }

  return "desconhecido";
}

export function mensagemEstadoProcessoAberto(
  estado: EstadoProcessoAberto,
  desde?: string | Date | null,
): string {
  const data = formatarDesdePtBr(desde);

  switch (estado) {
    case "pending":
    case "in_process":
      return data
        ? `Você já tem um pagamento em andamento desde ${data}. Aguarde a confirmação ou use Atualizar.`
        : "Você já tem um pagamento em andamento. Aguarde a confirmação ou use Atualizar.";
    case "recycling":
      return "Não conseguimos cobrar. O Mercado Pago vai tentar novamente (até 4x em ~10 dias).";
    case "rejected":
      return "O pagamento foi recusado. Você já pode iniciar uma nova tentativa.";
    case "cancelled":
      return "A tentativa anterior foi cancelada. Você já pode iniciar uma nova tentativa.";
    case "approved":
      return "Pagamento confirmado. Sua assinatura está sendo ativada.";
    default:
      return "Você já tem um pagamento em andamento. Aguarde a confirmação ou use Atualizar.";
  }
}

export function acoesParaEstadoProcessoAberto(
  estado: EstadoProcessoAberto,
): AcaoProcessoAberto[] {
  switch (estado) {
    case "pending":
    case "in_process":
    case "desconhecido":
      return ["aguardar", "atualizar", "cancelar_tentativa"];
    case "recycling":
      return ["aguardar", "atualizar"];
    case "rejected":
    case "cancelled":
    case "approved":
      return [];
  }
}

export function montarProcessoAbertoInfo(opts: {
  estado: EstadoProcessoAberto;
  desde?: string | Date | null;
  claimId?: string | null;
  preferenceId?: string | null;
  paymentId?: string | null;
  preapprovalId?: string | null;
  subscriptionId?: string | null;
}): ProcessoAbertoInfo {
  return {
    estado: opts.estado,
    mensagem: mensagemEstadoProcessoAberto(opts.estado, opts.desde),
    desde: opts.desde
      ? typeof opts.desde === "string"
        ? opts.desde
        : opts.desde.toISOString()
      : null,
    acoes: acoesParaEstadoProcessoAberto(opts.estado),
    claimId: opts.claimId ?? null,
    preferenceId: opts.preferenceId ?? null,
    paymentId: opts.paymentId ?? null,
    preapprovalId: opts.preapprovalId ?? null,
    subscriptionId: opts.subscriptionId ?? null,
  };
}
