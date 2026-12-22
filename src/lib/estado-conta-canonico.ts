/**
 * Fonte canônica única do estado de pagamento/plano da conta.
 * Painel, pós-checkout e consumidores de `modoPlano` derivam o modo via
 * `estadoCanonicoParaModoExibicao` — nunca via `selecionarAssinaturaParaExibicao`.
 *
 * REGRA MÃE: nada é ATIVO/pago sem prova `mpStatus === "accredited"`
 * (exceção explícita: ATIVA + recycling de cliente já pago → ATIVO com aviso).
 *
 * REGRA DO TRIAL: TRIAL só é o estado *exibido* quando não há tentativa
 * VIGENTE (PENDENTE/ATIVA) em andamento (provisório / aguardando / recusado).
 * Subscriptions CANCELADAS do histórico nunca ditam o estado atual.
 * O acesso do trial é preservado em `temAcessoGeral` enquanto `trialExpiraEm`
 * for vigente.
 *
 * Nota: importa `@/lib/assinatura-acesso` (enums Prisma) — usar em Server
 * Components / rotas API. Telas Client devem receber o resultado já calculado.
 */

import {
  MSG_AGUARDANDO_PIX,
} from "@/lib/acesso-provisorio";
import {
  contaTevePagamentoAcreditado,
  encontrarAssinaturaAcessoProvisorio,
  encontrarAssinaturaAguardandoConfirmacaoCartao,
  encontrarAssinaturaAguardandoPix,
  encontrarAssinaturaAtivaPaga,
  encontrarAssinaturaRecusada,
  encontrarAssinaturaTrialAtiva,
  encontrarUltimaAssinaturaAcreditadaEncerrada,
  encontrarUltimaAssinaturaCanceladaRecusada,
  fimPeriodoPago,
  periodoPagoAindaVigente,
  subscriptionTemPagamentoAcreditado,
  type SubscriptionAcesso,
} from "@/lib/assinatura-acesso";
import { cobraEmRetry } from "@/lib/mp-cobranca-status";

export type EstadoContaCanonico =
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

export type CtaContaCanonico =
  | "refazer checkout"
  | "renovar"
  | "atualizar cartão"
  | "reativar"
  | null;

export type ContaParaEstadoCanonico = {
  status: string;
  trialExpiraEm: Date | null;
};

export type ResultadoEstadoContaCanonico = {
  estado: EstadoContaCanonico;
  temAcessoGeral: boolean;
  temAcessoDominio: boolean;
  mensagem: string | null;
  cta: CtaContaCanonico;
  planoNome: string | null;
  acessoProvisorioAte?: Date | null;
  diasRestantes?: number | null;
  /** ATIVA + recycling de cliente já pago — renovação em retentativa. */
  avisoRenovacao?: boolean;
  /**
   * Transições concorrentes ortogonais ao `estado` (modo de vida).
   * Podem coexistir — a UI deve renderizar cada flag independentemente.
   */
  flags: FlagsEstadoContaCanonico;
};

/**
 * Flags ortogonais — não alteram o `estado` canônico.
 * Ver `docs/estado-canonico-v2.md`.
 */
export type FlagsEstadoContaCanonico = {
  /** PaymentAttempt UPGRADE aberto e/ou upgradeParaPlanoId preenchido. */
  upgradeEmVoo: boolean;
  /** proximoPlanoId != null (downgrade agendado para renovação). */
  downgradeAgendado: boolean;
  /** trocaMetodoAgendadaPara != null (CARTAO↔PIX na renovação). */
  trocaMetodoAgendada: boolean;
  /** mpStatus authorized/pending com ultimaReconciliacaoEm stale (>3 min). */
  reconciliacaoPendente: boolean;
  /** payment/subscription com refunded ou charged_back na janela recente. */
  chargebackDetectado: boolean;
};

export const FLAGS_CANONICO_ZERADAS: FlagsEstadoContaCanonico = {
  upgradeEmVoo: false,
  downgradeAgendado: false,
  trocaMetodoAgendada: false,
  reconciliacaoPendente: false,
  chargebackDetectado: false,
};

/** Janela para chargebackDetectado (dias). */
export const CHARGEBACK_FLAGS_DIAS = 30;

/** Stale de reconciliacaoPendente — alinhado ao reconcile on-demand. */
export const RECONCILIACAO_PENDENTE_STALE_MS = 3 * 60 * 1000;

/**
 * Contexto opcional (pré-carregado no server) para flags que exigem query extra.
 * Sem contexto, flags usam só o que cabe em `SubscriptionAcesso`.
 */
export type ContextoFlagsCanonico = {
  /** Há PaymentAttempt motivo=UPGRADE status=PENDENTE. */
  upgradeAttemptAberto?: boolean;
  /** Há payment/attempt refunded|charged_back na janela. */
  chargebackDetectado?: boolean;
};

/** Cartão authorized sem janela — mensagem canônica (pós-checkout / painel). */
export const MSG_CANONICO_AGUARDANDO_CONFIRMACAO =
  "Pagamento em confirmação. O acesso definitivo é liberado após a aprovação.";

/** Domínio incluso no plano, mas travado no provisório (temAcessoDominio=false). */
export const MSG_CANONICO_DOMINIO_PROVISORIO =
  "Conectar domínio próprio — aguarde a confirmação do seu pagamento.";

export const MSG_CANONICO_VENCIDO =
  "Seu plano venceu. Renove para continuar.";

export const MSG_CANONICO_AVISO_RENOVACAO =
  "Não conseguimos renovar sua assinatura. Estamos tentando novamente.";

export const MSG_CANONICO_CANCELADO_COM_ACESSO_PREFIXO =
  "Assinatura cancelada. Você tem acesso até ";

export const MSG_CANONICO_RECUSADO =
  "Não conseguimos confirmar seu pagamento. Refaça o checkout para continuar.";

export const MSG_CANONICO_TRIAL_APOS_RECUSA =
  "Seu pagamento foi recusado. Você continua no período de teste.";

export const MSG_CANONICO_BLOQUEADO_APOS_RECUSA =
  "Seu pagamento foi recusado. Refaça o checkout para continuar.";

export const MSG_CANONICO_CANCELADO =
  "Sua assinatura foi cancelada. Escolha um plano para voltar a usar.";

export const MSG_CANONICO_NENHUM_PLANO =
  "Nenhum plano ativo. Escolha um plano para começar.";

export function mensagemProvisorioCanonico(_planoNome: string | null): string {
  return "Acesso provisório ativo — você está usando os benefícios do plano enquanto confirmamos o pagamento.";
}

export function mensagemTrialCanonico(diasRestantes: number): string {
  return `Período de teste — ${diasRestantes} dias restantes.`;
}

function planoPermiteDominio(
  plan: SubscriptionAcesso["plan"] | null | undefined,
): boolean {
  return Boolean(plan?.temDominioCustom);
}

function calcularDiasRestantes(ate: Date, agora: Date): number {
  const diff = ate.getTime() - agora.getTime();
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function formatarDataAcesso(ate: Date): string {
  const dd = String(ate.getDate()).padStart(2, "0");
  const mm = String(ate.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}`;
}

function trialContaVigente(
  conta: ContaParaEstadoCanonico,
  agora: Date,
): boolean {
  return (
    conta.trialExpiraEm !== null &&
    conta.trialExpiraEm.getTime() > agora.getTime()
  );
}

function nomePlano(sub: SubscriptionAcesso | null): string | null {
  const nome = sub?.plan?.nome?.trim();
  return nome || null;
}

/**
 * ATIVO canônico: prova accredited vigente, OU recycling de assinatura ATIVA
 * (cliente que já era pago — mpStatus sobrescrito pela retentativa).
 * Admin sem PreApproval continua ATIVO (concessão, não “pago MP”).
 * NUNCA: authorized / pendente de 1ª cobrança.
 */
function encontrarAssinaturaAtivoCanonico<T extends SubscriptionAcesso>(
  subscriptions: T[],
): { sub: T; avisoRenovacao: boolean } | null {
  const ativa = encontrarAssinaturaAtivaPaga(subscriptions);
  if (!ativa) return null;

  const avisoRenovacao = cobraEmRetry(ativa.mpStatus);
  if (avisoRenovacao) {
    return { sub: ativa, avisoRenovacao: true };
  }
  if (subscriptionTemPagamentoAcreditado(ativa)) {
    return { sub: ativa, avisoRenovacao: false };
  }
  // Admin concedeu (sem PreApproval) — não é “pago MP”, mas plano vigente.
  if (!ativa.mpPreapprovalId?.trim()) {
    return { sub: ativa, avisoRenovacao: false };
  }
  // Transição de renovação (pending/…) em ATIVA já acreditada no ciclo:
  // encontrarAssinaturaAtivaPaga já excluiu authorized; mantém ATIVO.
  return { sub: ativa, avisoRenovacao: false };
}

function resultadoBase(
  partial: Omit<ResultadoEstadoContaCanonico, "flags"> & {
    flags?: FlagsEstadoContaCanonico;
  },
): ResultadoEstadoContaCanonico {
  return {
    acessoProvisorioAte: null,
    diasRestantes: null,
    avisoRenovacao: false,
    flags: FLAGS_CANONICO_ZERADAS,
    ...partial,
  };
}

/**
 * Calcula flags ortogonais a partir das subscriptions (+ contexto server opcional).
 * Independente do `estado` — várias flags podem ser true ao mesmo tempo.
 */
export function calcularFlagsEstadoConta(
  subscriptions: SubscriptionAcesso[],
  agora: Date = new Date(),
  ctx?: ContextoFlagsCanonico,
): FlagsEstadoContaCanonico {
  let upgradeEmVoo = Boolean(ctx?.upgradeAttemptAberto);
  let downgradeAgendado = false;
  let trocaMetodoAgendada = false;
  let reconciliacaoPendente = false;
  let chargebackDetectado = Boolean(ctx?.chargebackDetectado);

  for (const sub of subscriptions) {
    if (sub.upgradeParaPlanoId) upgradeEmVoo = true;
    if (sub.proximoPlanoId) downgradeAgendado = true;
    if (sub.trocaMetodoAgendadaPara) trocaMetodoAgendada = true;

    const mp = (sub.mpStatus ?? "").toLowerCase();
    if (mp === "refunded" || mp === "charged_back") {
      chargebackDetectado = true;
    }

    if (
      (mp === "authorized" || mp === "pending") &&
      sub.mpPreapprovalId?.trim()
    ) {
      const ultima = sub.ultimaReconciliacaoEm;
      if (
        !ultima ||
        agora.getTime() - ultima.getTime() >= RECONCILIACAO_PENDENTE_STALE_MS
      ) {
        reconciliacaoPendente = true;
      }
    }
  }

  return {
    upgradeEmVoo,
    downgradeAgendado,
    trocaMetodoAgendada,
    reconciliacaoPendente,
    chargebackDetectado,
  };
}

/**
 * Prioridade (primeiro que casar vence) — só tentativa VIGENTE + conta:
 * 1. ATIVO (accredited vigente / recycling com aviso)
 * 2. CANCELADO_COM_ACESSO (accredited cancelada com período restante)
 * 3. RECUSADO (só PENDENTE/ATIVA vigente com recusa — nunca CANCELADA)
 * 4. PROVISORIO
 * 5. AGUARDANDO_PIX
 * 6. AGUARDANDO_CONFIRMACAO
 * 7. TRIAL (trialExpiraEm vigente e sem tentativa vigente em andamento)
 * 8. VENCIDO
 * 9. CANCELADO / NENHUM_PLANO
 *
 * Acesso do trial: `temAcessoGeral` permanece true em RECUSADO/AGUARDANDO_*
 * enquanto `trialExpiraEm` for vigente — a exibição é do pagamento, o acesso
 * de fundo do trial não é perdido.
 *
 * `flags` são ortogonais ao estado e podem coexistir (ver docs/estado-canonico-v2.md).
 */
export function estadoContaCanonico(
  conta: ContaParaEstadoCanonico,
  subscriptions: SubscriptionAcesso[],
  agora: Date = new Date(),
  flagsCtx?: ContextoFlagsCanonico,
): ResultadoEstadoContaCanonico {
  const flags = calcularFlagsEstadoConta(subscriptions, agora, flagsCtx);
  const comFlags = (
    partial: Omit<ResultadoEstadoContaCanonico, "flags">,
  ): ResultadoEstadoContaCanonico => resultadoBase({ ...partial, flags });

  const jaTeveAccredited = contaTevePagamentoAcreditado(subscriptions);
  const trialVigente = trialContaVigente(conta, agora);

  // 1. ATIVO
  const ativo = encontrarAssinaturaAtivoCanonico(subscriptions);
  if (ativo) {
    const permiteDominio = planoPermiteDominio(ativo.sub.plan);
    return comFlags({
      estado: "ATIVO",
      temAcessoGeral: true,
      temAcessoDominio: permiteDominio,
      mensagem: ativo.avisoRenovacao ? MSG_CANONICO_AVISO_RENOVACAO : null,
      cta: ativo.avisoRenovacao ? "atualizar cartão" : null,
      planoNome: nomePlano(ativo.sub),
      avisoRenovacao: ativo.avisoRenovacao,
      diasRestantes: (() => {
        const fim = fimPeriodoPago(ativo.sub);
        return fim ? calcularDiasRestantes(fim, agora) : null;
      })(),
    });
  }

  // 2. CANCELADO_COM_ACESSO
  const ultimaAcreditada =
    encontrarUltimaAssinaturaAcreditadaEncerrada(subscriptions);
  if (ultimaAcreditada && periodoPagoAindaVigente(ultimaAcreditada, agora)) {
    const acessoAte = fimPeriodoPago(ultimaAcreditada)!;
    return comFlags({
      estado: "CANCELADO_COM_ACESSO",
      temAcessoGeral: true,
      temAcessoDominio: planoPermiteDominio(ultimaAcreditada.plan),
      mensagem: `${MSG_CANONICO_CANCELADO_COM_ACESSO_PREFIXO}${formatarDataAcesso(acessoAte)}.`,
      cta: "reativar",
      planoNome: nomePlano(ultimaAcreditada),
      diasRestantes: calcularDiasRestantes(acessoAte, agora),
    });
  }

  // 3. RECUSADO — só tentativa vigente (PENDENTE/ATIVA); CANCELADA não entra
  const recusada = encontrarAssinaturaRecusada(subscriptions);
  if (recusada) {
    return comFlags({
      estado: "RECUSADO",
      temAcessoGeral: trialVigente,
      temAcessoDominio: false,
      mensagem: MSG_CANONICO_RECUSADO,
      cta: "refazer checkout",
      planoNome: nomePlano(recusada),
      diasRestantes: trialVigente
        ? calcularDiasRestantes(conta.trialExpiraEm!, agora)
        : null,
    });
  }

  // 4. PROVISORIO
  const provisoria = encontrarAssinaturaAcessoProvisorio(subscriptions, agora);
  if (provisoria) {
    const plano = nomePlano(provisoria);
    return comFlags({
      estado: "PROVISORIO",
      temAcessoGeral: true,
      temAcessoDominio: false,
      mensagem: mensagemProvisorioCanonico(plano),
      cta: null,
      planoNome: plano,
      acessoProvisorioAte: provisoria.acessoProvisorioAte ?? null,
      diasRestantes: trialVigente
        ? calcularDiasRestantes(conta.trialExpiraEm!, agora)
        : null,
    });
  }

  // 5. AGUARDANDO_PIX
  const aguardandoPix = encontrarAssinaturaAguardandoPix(subscriptions);
  if (aguardandoPix) {
    return comFlags({
      estado: "AGUARDANDO_PIX",
      temAcessoGeral: trialVigente,
      temAcessoDominio: false,
      mensagem: MSG_AGUARDANDO_PIX,
      cta: null,
      planoNome: nomePlano(aguardandoPix),
      diasRestantes: trialVigente
        ? calcularDiasRestantes(conta.trialExpiraEm!, agora)
        : null,
    });
  }

  // 6. AGUARDANDO_CONFIRMACAO
  const aguardandoConfirmacao =
    encontrarAssinaturaAguardandoConfirmacaoCartao(subscriptions);
  if (aguardandoConfirmacao) {
    return comFlags({
      estado: "AGUARDANDO_CONFIRMACAO",
      temAcessoGeral: trialVigente,
      temAcessoDominio: false,
      mensagem: MSG_CANONICO_AGUARDANDO_CONFIRMACAO,
      cta: null,
      planoNome: nomePlano(aguardandoConfirmacao),
      diasRestantes: trialVigente
        ? calcularDiasRestantes(conta.trialExpiraEm!, agora)
        : null,
    });
  }

  // 7. TRIAL — só quando não há pagamento em andamento
  if (trialVigente && !jaTeveAccredited) {
    const trialSub = encontrarAssinaturaTrialAtiva(subscriptions);
    const dias = calcularDiasRestantes(conta.trialExpiraEm!, agora);
    // Aviso vem da CANCELADA mais recente com cobraRecusada — não dita o estado.
    const recusaHistorico =
      encontrarUltimaAssinaturaCanceladaRecusada(subscriptions);
    const msgTrial = mensagemTrialCanonico(dias);
    return comFlags({
      estado: "TRIAL",
      temAcessoGeral: true,
      temAcessoDominio: false,
      mensagem: recusaHistorico
        ? MSG_CANONICO_TRIAL_APOS_RECUSA
        : msgTrial,
      cta: recusaHistorico ? "refazer checkout" : null,
      planoNome: nomePlano(trialSub) ?? "Trial",
      diasRestantes: dias,
    });
  }

  // 8. VENCIDO — teve accredited, período acabou em definitivo
  if (ultimaAcreditada) {
    return comFlags({
      estado: "VENCIDO",
      temAcessoGeral: false,
      temAcessoDominio: false,
      mensagem: MSG_CANONICO_VENCIDO,
      cta: "renovar",
      planoNome: nomePlano(ultimaAcreditada),
      diasRestantes: 0,
    });
  }

  // Trial subscription ATIVA sem trialExpiraEm na conta (legado)
  if (!jaTeveAccredited) {
    const trialSub = encontrarAssinaturaTrialAtiva(subscriptions);
    if (trialSub) {
      const recusaHistorico =
        encontrarUltimaAssinaturaCanceladaRecusada(subscriptions);
      return comFlags({
        estado: "TRIAL",
        temAcessoGeral: true,
        temAcessoDominio: false,
        mensagem: recusaHistorico ? MSG_CANONICO_TRIAL_APOS_RECUSA : null,
        cta: recusaHistorico ? "refazer checkout" : null,
        planoNome: nomePlano(trialSub) ?? "Trial",
      });
    }
  }

  // 9. CANCELADO / NENHUM_PLANO — bloqueio após recusa sem trial/plano
  const recusaHistorico =
    encontrarUltimaAssinaturaCanceladaRecusada(subscriptions);
  const teveRecusaNoHistorico = Boolean(recusaHistorico);

  if (conta.status === "CANCELADO") {
    return comFlags({
      estado: "CANCELADO",
      temAcessoGeral: false,
      temAcessoDominio: false,
      mensagem: teveRecusaNoHistorico
        ? MSG_CANONICO_BLOQUEADO_APOS_RECUSA
        : MSG_CANONICO_CANCELADO,
      cta: "renovar",
      planoNome: null,
    });
  }

  return comFlags({
    estado: "NENHUM_PLANO",
    temAcessoGeral: false,
    temAcessoDominio: false,
    mensagem: teveRecusaNoHistorico
      ? MSG_CANONICO_BLOQUEADO_APOS_RECUSA
      : MSG_CANONICO_NENHUM_PLANO,
    cta: teveRecusaNoHistorico ? "refazer checkout" : null,
    planoNome: null,
  });
}

/** Mapeia estado canônico → modo da UI (`modoPlano`). Fonte única — 1-para-1. */
export function estadoCanonicoParaModoExibicao(
  estado: EstadoContaCanonico,
):
  | "trial"
  | "ativo"
  | "acesso_provisorio"
  | "aguardando_pix"
  | "aguardando_confirmacao"
  | "recusado"
  | "cancelado_com_acesso"
  | "vencido"
  | "cancelado"
  | "nenhum_plano" {
  switch (estado) {
    case "TRIAL":
      return "trial";
    case "ATIVO":
      return "ativo";
    case "PROVISORIO":
      return "acesso_provisorio";
    case "AGUARDANDO_PIX":
      return "aguardando_pix";
    case "AGUARDANDO_CONFIRMACAO":
      return "aguardando_confirmacao";
    case "RECUSADO":
      return "recusado";
    case "CANCELADO_COM_ACESSO":
      return "cancelado_com_acesso";
    case "VENCIDO":
      return "vencido";
    case "CANCELADO":
      return "cancelado";
    case "NENHUM_PLANO":
      return "nenhum_plano";
    default: {
      const _exhaustive: never = estado;
      return _exhaustive;
    }
  }
}

/**
 * Identifica a subscription do card/histórico a partir do estado canônico.
 * Nunca decide o MODO — só escolhe qual row mostrar.
 */
export function assinaturaParaEstadoCanonico<T extends SubscriptionAcesso>(
  estado: EstadoContaCanonico,
  subscriptions: T[],
  agora: Date = new Date(),
): T | null {
  switch (estado) {
    case "ATIVO":
      return encontrarAssinaturaAtivoCanonico(subscriptions)?.sub ?? null;
    case "CANCELADO_COM_ACESSO":
    case "VENCIDO":
      return encontrarUltimaAssinaturaAcreditadaEncerrada(subscriptions);
    case "RECUSADO":
      return encontrarAssinaturaRecusada(subscriptions);
    case "PROVISORIO":
      return encontrarAssinaturaAcessoProvisorio(subscriptions, agora);
    case "AGUARDANDO_PIX":
      return encontrarAssinaturaAguardandoPix(subscriptions);
    case "AGUARDANDO_CONFIRMACAO":
      return encontrarAssinaturaAguardandoConfirmacaoCartao(subscriptions);
    case "TRIAL":
      return encontrarAssinaturaTrialAtiva(subscriptions);
    case "CANCELADO":
    case "NENHUM_PLANO":
      return null;
    default: {
      const _exhaustive: never = estado;
      return _exhaustive;
    }
  }
}

/** Mensagem de domínio durante provisório (temAcessoDominio=false). */
export function mensagemDominioSeProvisorio(
  estado: EstadoContaCanonico,
): string | null {
  return estado === "PROVISORIO" ? MSG_CANONICO_DOMINIO_PROVISORIO : null;
}
