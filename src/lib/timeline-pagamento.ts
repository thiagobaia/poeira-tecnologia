/**
 * Tipos e apresentação da timeline / reconciliação manual —
 * seguros para Client Components. Sem Prisma / MP / estado-conta-canonico.
 */

import { cobraRecusada } from "@/lib/mp-cobranca-status";

/** Janela (dias) em que o pagamento confirmado ainda aparece como linha discreta. */
export const TIMELINE_OK_DIAS = 7;

export type SnapshotTimelinePagamento = {
  estado:
    | "TRIAL"
    | "PROVISORIO"
    | "ATIVO"
    | "AGUARDANDO_PIX"
    | "AGUARDANDO_CONFIRMACAO"
    | "RECUSADO"
    | "CANCELADO_COM_ACESSO"
    | "VENCIDO"
    | "CANCELADO"
    | "NENHUM_PLANO";
  modoPlano:
    | "trial"
    | "ativo"
    | "acesso_provisorio"
    | "aguardando_pix"
    | "aguardando_confirmacao"
    | "recusado"
    | "cancelado_com_acesso"
    | "vencido"
    | "cancelado"
    | "nenhum_plano";
  mensagem: string | null;
  acessoProvisorioAte: string | null;
  subscriptionId: string | null;
  criadaEm: string | null;
  acessoProvisorioIniciadoEm: string | null;
  canceladaEm: string | null;
  mpStatus: string | null;
  metodoPagamento: "CARTAO" | "PIX" | "BOLETO" | null;
  /** Próxima cobrança / renovação (`proximaCobranca ?? renovaEm`). */
  proximaCobranca: string | null;
  /**
   * Confirmação da cobrança vigente (ISO). Null se ainda não confirmada.
   * Usado só para apresentação (janela TIMELINE_OK_DIAS).
   */
  confirmadoEm: string | null;
  aindaProcessando: boolean;
  ultimaAtualizacao: string;
};

/** Modo visual derivado — sem flag manual / prop booleana solta. */
export type ModoApresentacaoPagamento =
  | "processando"
  | "recusado"
  | "confirmado_recente"
  | "oculto";

/**
 * Deriva o que renderizar a partir do estado canônico + data de confirmação.
 * Fonte única de visibilidade do bloco de acompanhamento no Meu Plano.
 */
export function derivarModoApresentacaoPagamento(
  estado: SnapshotTimelinePagamento["estado"] | null | undefined,
  confirmadoEm: string | null | undefined,
  opts?: {
    mpStatus?: string | null;
    agora?: Date;
    /** Bug 6: nova tentativa sob CANCELADO_COM_ACESSO. */
    aindaProcessando?: boolean;
  },
): ModoApresentacaoPagamento {
  if (!estado) return "oculto";

  if (
    estado === "PROVISORIO" ||
    estado === "AGUARDANDO_CONFIRMACAO" ||
    estado === "AGUARDANDO_PIX"
  ) {
    return "processando";
  }

  // Camada de reativação: canônico continua CANCELADO_COM_ACESSO.
  if (estado === "CANCELADO_COM_ACESSO" && opts?.aindaProcessando) {
    return "processando";
  }

  if (estado === "ATIVO") {
    if (!confirmadoEm) return "oculto";
    const confirmado = new Date(confirmadoEm).getTime();
    if (Number.isNaN(confirmado)) return "oculto";
    const agora = opts?.agora ?? new Date();
    const janelaMs = TIMELINE_OK_DIAS * 24 * 60 * 60 * 1000;
    if (agora.getTime() - confirmado < janelaMs) {
      return "confirmado_recente";
    }
    return "oculto";
  }

  if (estado === "RECUSADO" || cobraRecusada(opts?.mpStatus)) {
    return "recusado";
  }

  return "oculto";
}

/** Snapshot descreve uma tentativa que terminou em recusa (timeline ✕ Recusado). */
export function snapshotTimelineEhTentativaRecusada(
  snapshot: SnapshotTimelinePagamento | null | undefined,
): boolean {
  if (!snapshot) return false;
  if (snapshot.estado === "RECUSADO") return true;
  return cobraRecusada(snapshot.mpStatus);
}

/**
 * Melhor data disponível para “confirmação” sem alterar cobrança/webhook.
 * Preferência: início do provisório (autorização) → criação da tentativa.
 */
export function resolverConfirmadoEmCobrancaVigente(opts: {
  estado: SnapshotTimelinePagamento["estado"];
  acessoProvisorioIniciadoEm: Date | string | null | undefined;
  criadaEm: Date | string | null | undefined;
}): string | null {
  if (opts.estado !== "ATIVO") return null;
  const bruto = opts.acessoProvisorioIniciadoEm ?? opts.criadaEm ?? null;
  if (!bruto) return null;
  if (bruto instanceof Date) {
    if (Number.isNaN(bruto.getTime())) return null;
    return bruto.toISOString();
  }
  const d = new Date(bruto);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

/**
 * @deprecated Preferir `derivarModoApresentacaoPagamento` — a UI decide o modo.
 * Mantido para callers que só precisam de “há algo a mostrar?”.
 */
export function deveExibirTimelinePagamento(
  snapshot: SnapshotTimelinePagamento | null | undefined,
  agora: Date = new Date(),
): boolean {
  if (!snapshot) return false;
  const modo = derivarModoApresentacaoPagamento(
    snapshot.estado,
    snapshot.confirmadoEm,
    { mpStatus: snapshot.mpStatus, agora, aindaProcessando: snapshot.aindaProcessando },
  );
  return modo !== "oculto";
}
