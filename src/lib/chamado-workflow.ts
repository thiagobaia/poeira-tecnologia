import type { ChamadoStatus } from "@/generated/prisma/client";

/**
 * Transições manuais permitidas (profissional / atendente).
 * SUPER_ADMIN pode qualquer transição (exceto no-op).
 */
const TRANSICOES_PROFISSIONAL: Record<ChamadoStatus, ChamadoStatus[]> = {
  ABERTO: ["EM_ATENDIMENTO", "FECHADO"],
  EM_ATENDIMENTO: [
    "AGUARDANDO_CLIENTE",
    "AGUARDANDO_INTERNO",
    "RESOLVIDO",
    "FECHADO",
  ],
  AGUARDANDO_CLIENTE: ["EM_ATENDIMENTO", "RESOLVIDO", "FECHADO"],
  AGUARDANDO_INTERNO: ["EM_ATENDIMENTO", "RESOLVIDO", "FECHADO"],
  RESOLVIDO: ["FECHADO", "EM_ATENDIMENTO"],
  FECHADO: [],
};

export function podeTransicionarStatus(
  de: ChamadoStatus,
  para: ChamadoStatus,
  opts?: { isAdmin?: boolean },
): boolean {
  if (de === para) return true;
  if (opts?.isAdmin) return true;
  return TRANSICOES_PROFISSIONAL[de]?.includes(para) ?? false;
}

/** Status após o cliente enviar mensagem na thread. */
export function statusAposMensagemCliente(
  statusAtual: ChamadoStatus,
): ChamadoStatus | null {
  if (statusAtual === "AGUARDANDO_CLIENTE" || statusAtual === "RESOLVIDO") {
    return "EM_ATENDIMENTO";
  }
  return null;
}

/** Status após profissional/admin responder na thread. */
export function statusAposMensagemAtendente(
  statusAtual: ChamadoStatus,
): ChamadoStatus | null {
  if (
    statusAtual === "ABERTO" ||
    statusAtual === "AGUARDANDO_INTERNO" ||
    statusAtual === "AGUARDANDO_CLIENTE"
  ) {
    return "EM_ATENDIMENTO";
  }
  return null;
}

export function timestampsParaStatus(status: ChamadoStatus): {
  resolvidoEm?: Date | null;
  fechadoEm?: Date | null;
} {
  if (status === "RESOLVIDO") {
    return { resolvidoEm: new Date() };
  }
  if (status === "FECHADO") {
    return { fechadoEm: new Date() };
  }
  if (status === "EM_ATENDIMENTO" || status === "ABERTO") {
    return { resolvidoEm: null, fechadoEm: null };
  }
  return {};
}
