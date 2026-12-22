import type { AssinaturaStatus, StatusAgendamento } from "@/generated/prisma/client";

/** Atendimentos com vínculo externo ou realizados — não inclui cancelados. */
export const STATUS_AGENDAMENTO_HISTORICO_EXTERNO: StatusAgendamento[] = [
  "COMPARECEU",
  "FALTOU",
  "AGUARDANDO",
  "CONFIRMADO",
];

/** Assinaturas com vínculo real de cliente — não inclui canceladas sem uso. */
export const STATUS_ASSINATURA_HISTORICO_EXTERNO: AssinaturaStatus[] = [
  "ATIVA",
  "VENCIDA",
  "PENDENTE",
];

export const MENSAGEM_EXCLUSAO_HISTORICO_EXTERNO =
  "Não é possível excluir item com histórico; desative-o.";

export function produtoTemHistoricoExterno(counts: {
  vendas: number;
  reservas: number;
}): boolean {
  return counts.vendas > 0 || counts.reservas > 0;
}

export function profissionalTemHistoricoExterno(
  agendamentosExternos: number,
): boolean {
  return agendamentosExternos > 0;
}

export function planoTemHistoricoExterno(assinaturasExternas: number): boolean {
  return assinaturasExternas > 0;
}
