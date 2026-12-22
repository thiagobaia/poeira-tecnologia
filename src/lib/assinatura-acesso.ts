import {
  AccountStatus,
  MetodoPagamento,
  SubscriptionStatus,
  type Plan,
  type Subscription,
} from "@/generated/prisma/client";
import {
  acessoProvisorioVigente,
} from "@/lib/acesso-provisorio";
import { cobraEmRetry, cobraRecusada } from "@/lib/mp-cobranca-status";

/** Campos mínimos para decidir plano/exibição e fim do período pago. */
export type SubscriptionAcesso = Pick<
  Subscription,
  | "id"
  | "status"
  | "mpStatus"
  | "mpPaymentId"
  | "mpPreapprovalId"
  | "proximaCobranca"
  | "renovaEm"
  | "cortesiaAte"
  | "criadaEm"
  | "canceladaEm"
  | "precoPagoNoMomento"
  | "acessoProvisorioIniciadoEm"
  | "acessoProvisorioAte"
> & {
  plan: Pick<Plan, "id" | "nome"> & Partial<Plan>;
  /** Opcional: registros antigos podem não ter. */
  metodoPagamento?: MetodoPagamento | null;
  /** Opcionais — usados pelas flags ortogonais do estado canônico. */
  proximoPlanoId?: string | null;
  upgradeParaPlanoId?: string | null;
  trocaMetodoAgendadaPara?: MetodoPagamento | null;
  ultimaReconciliacaoEm?: Date | null;
};

export type ModoPlanoExibicao =
  | "trial"
  | "ativo"
  | "acesso_provisorio"
  | "aguardando_pix"
  | "aguardando_confirmacao"
  | "recusado"
  | "cancelado_com_acesso"
  /** Era pago e o período acabou (exibição; não é motor de ativação). */
  | "vencido"
  /** Conta cancelada sem período restante — distinto de quem nunca teve plano. */
  | "cancelado"
  | "nenhum_plano";

export type SelecaoPlanoExibicao<T extends SubscriptionAcesso> = {
  assinatura: T | null;
  modo: ModoPlanoExibicao;
  /** Fim do período já pago (`proximaCobranca ?? renovaEm`). */
  acessoAte: Date | null;
  /** Fim do acesso provisório (PreApproval authorized, 1ª cobrança pendente). */
  acessoProvisorioAte: Date | null;
  jaTevePagamentoAcreditado: boolean;
};

const TRIAL_PLAN_NOME = "Trial";

export function ehPlanoTrialNome(nome: string | null | undefined): boolean {
  return (nome ?? "").trim().toLowerCase() === TRIAL_PLAN_NOME.toLowerCase();
}

/**
 * Prova única de pagamento acreditado.
 * Somente `mpStatus === "accredited"` (webhook gravou approved + accredited).
 * NÃO prova pagamento: mpPaymentId sozinho, authorized, datas futuras,
 * Account ATIVO ou Subscription ATIVA.
 */
export function subscriptionTemPagamentoAcreditado(
  sub: Pick<SubscriptionAcesso, "mpStatus">,
): boolean {
  return (sub.mpStatus ?? "").trim().toLowerCase() === "accredited";
}

export type SubscriptionCobrancaContext = Pick<
  SubscriptionAcesso,
  "status" | "mpStatus" | "proximaCobranca" | "renovaEm"
>;

/**
 * 1ª cobrança da tentativa (PENDENTE, nunca accredited nesta linha).
 * Recusa terminal deve encerrar a tentativa — não é recycling de renovação.
 */
export function ehPrimeiraCobrancaAssinatura(
  sub: SubscriptionCobrancaContext,
): boolean {
  return (
    sub.status === SubscriptionStatus.PENDENTE &&
    !subscriptionTemPagamentoAcreditado(sub)
  );
}

/**
 * Renovação de assinatura já ATIVA (cliente que já pagou ou período vigente).
 * Recusa entra em recycling — Account permanece ATIVO até o MP desistir.
 */
export function ehRenovacaoAssinaturaAtiva(
  sub: SubscriptionCobrancaContext,
  agora: Date = new Date(),
): boolean {
  if (sub.status !== SubscriptionStatus.ATIVA) return false;
  if (subscriptionTemPagamentoAcreditado(sub)) return true;
  if (periodoPagoAindaVigente(sub, agora)) return true;
  if (cobraEmRetry(sub.mpStatus)) return true;
  return false;
}

export function contaTevePagamentoAcreditado(
  subscriptions: Pick<SubscriptionAcesso, "mpStatus">[],
): boolean {
  return subscriptions.some(subscriptionTemPagamentoAcreditado);
}

/**
 * Fim do período já pago. Não inventa data — retorna null se ausente.
 */
export function fimPeriodoPago(
  sub: Pick<SubscriptionAcesso, "proximaCobranca" | "renovaEm">,
): Date | null {
  return sub.proximaCobranca ?? sub.renovaEm ?? null;
}

export function periodoPagoAindaVigente(
  sub: Pick<SubscriptionAcesso, "proximaCobranca" | "renovaEm">,
  agora: Date = new Date(),
): boolean {
  const fim = fimPeriodoPago(sub);
  return fim !== null && fim.getTime() > agora.getTime();
}

function ordenarMaisRecente<T extends SubscriptionAcesso>(a: T, b: T): number {
  const aKey = (a.canceladaEm ?? a.criadaEm).getTime();
  const bKey = (b.canceladaEm ?? b.criadaEm).getTime();
  return bKey - aKey;
}

/**
 * Subscription ATIVA comercial que libera painel como “plano ativo”.
 *
 * Critérios (fail-closed na 1ª cobrança):
 * - pagamento acreditado (`mpStatus === "accredited"`), OU
 * - concedida pelo admin (ATIVA sem PreApproval MP), OU
 * - retentativa MP (`recycling` / waiting) após já ter sido ATIVA, OU
 * - ATIVA com PreApproval em status transitório de renovação (pending etc.)
 *
 * NUNCA: ATIVA + `authorized` — PreApproval autorizado sem payment accredited.
 * ATIVA sozinha NÃO prova pagamento no histórico (ver mp-cobranca-status).
 */
export function encontrarAssinaturaAtivaPaga<T extends SubscriptionAcesso>(
  subscriptions: T[],
): T | null {
  const ativas = subscriptions
    .filter((s) => {
      if (s.status !== SubscriptionStatus.ATIVA) return false;
      if (ehPlanoTrialNome(s.plan.nome)) return false;
      if (cobraRecusada(s.mpStatus)) return false;
      // Admin concedeu plano sem recorrência MP.
      if (!s.mpPreapprovalId?.trim()) return true;
      if (subscriptionTemPagamentoAcreditado(s)) return true;
      if (cobraEmRetry(s.mpStatus)) return true;
      // PreApproval authorized sem accredited = ainda não pagou.
      if ((s.mpStatus ?? "").trim().toLowerCase() === "authorized") {
        return false;
      }
      // Renovação em análise (pending/approved/…) — mantém ATIVA vigente.
      return true;
    })
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime());
  return ativas[0] ?? null;
}

/** Pix ou boleto — único caso válido para modo `aguardando_pix`. */
export function metodoEhPixOuBoleto(
  metodo?: MetodoPagamento | null,
): boolean {
  return metodo === MetodoPagamento.PIX || metodo === MetodoPagamento.BOLETO;
}

/** Cartão — nunca deve cair em `aguardando_pix`. */
export function metodoEhCartao(metodo?: MetodoPagamento | null): boolean {
  return metodo === MetodoPagamento.CARTAO;
}

const MP_STATUS_AGUARDANDO_PRIMEIRA = new Set([
  "authorized",
  "pending",
  "in_process",
  "pending_review_manual",
  "pending_contingency",
  "pending_waiting_payment",
  "approved",
]);

function mpStatusAguardandoPrimeiraCobranca(
  mpStatus?: string | null,
): boolean {
  return MP_STATUS_AGUARDANDO_PRIMEIRA.has(
    (mpStatus ?? "").trim().toLowerCase(),
  );
}

/**
 * Pendente de 1ª confirmação (authorized / análise), sem accredited e sem recusa.
 * Exige PreApproval (cartão / fluxos legados com assinatura).
 * Não inclui janela provisória vigente — use `encontrarAssinaturaAcessoProvisorio`.
 */
function candidataAguardandoPrimeiraCobranca(
  s: SubscriptionAcesso,
): boolean {
  if (ehPlanoTrialNome(s.plan.nome)) return false;
  if (s.status === SubscriptionStatus.CANCELADA) return false;
  if (!s.mpPreapprovalId?.trim()) return false;
  if (subscriptionTemPagamentoAcreditado(s)) return false;
  if (cobraRecusada(s.mpStatus)) return false;
  if (cobraEmRetry(s.mpStatus)) return false;
  return mpStatusAguardandoPrimeiraCobranca(s.mpStatus);
}

/**
 * Pix/boleto aguardando pagamento — Payment API (`mpPaymentId`) ou legado
 * com PreApproval. Não exige `mpPreapprovalId` (Pix puro não cria assinatura MP).
 */
function candidataAguardandoPix(s: SubscriptionAcesso): boolean {
  if (ehPlanoTrialNome(s.plan.nome)) return false;
  if (s.status === SubscriptionStatus.CANCELADA) return false;
  if (!metodoEhPixOuBoleto(s.metodoPagamento)) return false;
  if (metodoEhCartao(s.metodoPagamento)) return false;
  if (!s.mpPaymentId?.trim() && !s.mpPreapprovalId?.trim()) return false;
  if (subscriptionTemPagamentoAcreditado(s)) return false;
  if (cobraRecusada(s.mpStatus)) return false;
  if (cobraEmRetry(s.mpStatus)) return false;
  return mpStatusAguardandoPrimeiraCobranca(s.mpStatus);
}

/**
 * Assinatura comercial aguardando 1ª cobrança accredited
 * (PENDENTE ou ATIVA contaminada com authorized / em análise).
 * Não inclui janela provisória vigente — use `encontrarAssinaturaAcessoProvisorio`.
 */
export function encontrarAssinaturaAguardandoConfirmacao<
  T extends SubscriptionAcesso,
>(subscriptions: T[]): T | null {
  const candidatas = subscriptions
    .filter(candidataAguardandoPrimeiraCobranca)
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime());
  return candidatas[0] ?? null;
}

/** Pix/boleto ainda pendente — nunca cartão. */
export function encontrarAssinaturaAguardandoPix<
  T extends SubscriptionAcesso,
>(subscriptions: T[]): T | null {
  const candidatas = subscriptions
    .filter(candidataAguardandoPix)
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime());
  return candidatas[0] ?? null;
}

/**
 * Cartão authorized / em análise sem janela provisória e sem recusa.
 * Mensagem de confirmação — NÃO Pix.
 */
export function encontrarAssinaturaAguardandoConfirmacaoCartao<
  T extends SubscriptionAcesso,
>(subscriptions: T[]): T | null {
  const candidatas = subscriptions
    .filter(
      (s) =>
        candidataAguardandoPrimeiraCobranca(s) &&
        !metodoEhPixOuBoleto(s.metodoPagamento),
    )
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime());
  return candidatas[0] ?? null;
}

/**
 * Última CANCELADA com pagamento acreditado (mpStatus === "accredited").
 * Usada para `cancelado_com_acesso` — exige período futuro à parte.
 * Admin CANCELADA sem accredited não entra aqui.
 */
export function encontrarUltimaAssinaturaAcreditadaEncerrada<
  T extends SubscriptionAcesso,
>(subscriptions: T[]): T | null {
  const encerradas = subscriptions
    .filter(
      (s) =>
        s.status === SubscriptionStatus.CANCELADA &&
        subscriptionTemPagamentoAcreditado(s) &&
        !ehPlanoTrialNome(s.plan.nome),
    )
    .sort(ordenarMaisRecente);
  return encerradas[0] ?? null;
}

/** Trial real ATIVA (somente se a conta nunca teve pagamento acreditado). */
export function encontrarAssinaturaTrialAtiva<T extends SubscriptionAcesso>(
  subscriptions: T[],
): T | null {
  const trials = subscriptions
    .filter(
      (s) =>
        s.status === SubscriptionStatus.ATIVA && ehPlanoTrialNome(s.plan.nome),
    )
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime());
  return trials[0] ?? null;
}

/** Assinatura PENDENTE com acesso provisório ainda vigente. */
export function encontrarAssinaturaAcessoProvisorio<T extends SubscriptionAcesso>(
  subscriptions: T[],
  agora: Date = new Date(),
): T | null {
  const candidatas = subscriptions
    .filter(
      (s) =>
        !ehPlanoTrialNome(s.plan.nome) &&
        acessoProvisorioVigente(
          {
            status: s.status,
            mpStatus: s.mpStatus,
            mpPreapprovalId: s.mpPreapprovalId,
            mpPaymentId: s.mpPaymentId,
            acessoProvisorioIniciadoEm: s.acessoProvisorioIniciadoEm,
            acessoProvisorioAte: s.acessoProvisorioAte,
          },
          agora,
        ),
    )
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime());
  return candidatas[0] ?? null;
}

/**
 * Tentativa VIGENTE com recusa de cobrança (PENDENTE ou ATIVA).
 * - mpStatus rejeitado (`cc_rejected_*`, `rejected`, `rejected_*`)
 * - NÃO inclui CANCELADA do histórico — canceladas só entram no histórico de
 *   cobranças; o estado atual é ditado pela tentativa vigente + status da conta.
 * NÃO inclui cancelled/canceled “limpo” do PreApproval — isso é “nenhum_plano”.
 * NÃO inclui recycling (retentativa ainda em andamento).
 * Prioridade sobre aguardando_pix / aguardando_confirmacao, independente do método.
 */
export function encontrarAssinaturaRecusada<T extends SubscriptionAcesso>(
  subscriptions: T[],
): T | null {
  const candidatas = subscriptions
    .filter(
      (s) =>
        (s.status === SubscriptionStatus.PENDENTE ||
          s.status === SubscriptionStatus.ATIVA) &&
        !ehPlanoTrialNome(s.plan.nome) &&
        !subscriptionTemPagamentoAcreditado(s) &&
        !cobraEmRetry(s.mpStatus) &&
        cobraRecusada(s.mpStatus),
    )
    .sort(ordenarMaisRecente);
  return candidatas[0] ?? null;
}

/**
 * CANCELADA mais recente com `cobraRecusada(mpStatus)` — fonte do AVISO
 * pós-recusa (mensagem/CTA), sem ditar o estado canônico vigente.
 */
export function encontrarUltimaAssinaturaCanceladaRecusada<
  T extends SubscriptionAcesso,
>(subscriptions: T[]): T | null {
  const candidatas = subscriptions
    .filter(
      (s) =>
        s.status === SubscriptionStatus.CANCELADA &&
        !ehPlanoTrialNome(s.plan.nome) &&
        cobraRecusada(s.mpStatus),
    )
    .sort((a, b) => {
      const ta = (a.canceladaEm ?? a.criadaEm).getTime();
      const tb = (b.canceladaEm ?? b.criadaEm).getTime();
      return tb - ta;
    });
  return candidatas[0] ?? null;
}

/**
 * Fonte da timeline do Meu Plano: última tentativa comercial com
 * preapproval/payment — INCLUI CANCELADA por recusa. Viva (PENDENTE/ATIVA)
 * tem prioridade; senão a CANCELADA recusada mais recente; senão a mais
 * recente com tentativa. Novo checkout (PENDENTE mais nova) reinicia a timeline.
 */
export function encontrarUltimaTentativaPagamentoParaTimeline<
  T extends SubscriptionAcesso,
>(subscriptions: T[]): T | null {
  const candidatas = subscriptions.filter(
    (s) =>
      !ehPlanoTrialNome(s.plan.nome) &&
      Boolean(s.mpPreapprovalId?.trim() || s.mpPaymentId?.trim()),
  );
  if (candidatas.length === 0) return null;

  const vivas = candidatas
    .filter(
      (s) =>
        s.status === SubscriptionStatus.PENDENTE ||
        s.status === SubscriptionStatus.ATIVA,
    )
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime());
  if (vivas[0]) return vivas[0];

  const recusadas = candidatas
    .filter(
      (s) =>
        s.status === SubscriptionStatus.CANCELADA &&
        cobraRecusada(s.mpStatus),
    )
    .sort((a, b) => {
      const ta = (a.canceladaEm ?? a.criadaEm).getTime();
      const tb = (b.canceladaEm ?? b.criadaEm).getTime();
      return tb - ta;
    });
  if (recusadas[0]) return recusadas[0];

  return (
    candidatas.sort(
      (a, b) => b.criadaEm.getTime() - a.criadaEm.getTime(),
    )[0] ?? null
  );
}

/**
 * Bug 6: sob CANCELADO_COM_ACESSO, encontra Subscription PENDENTE/AUTHORIZED
 * criada depois do cancelamento (nova tentativa de reativação).
 */
export function encontrarNovaTentativaAposCancelamento<
  T extends SubscriptionAcesso,
>(subscriptions: T[], agora: Date = new Date()): T | null {
  const canceladaComAcesso = subscriptions
    .filter(
      (s) =>
        s.status === SubscriptionStatus.CANCELADA &&
        !ehPlanoTrialNome(s.plan.nome) &&
        subscriptionTemPagamentoAcreditado(s) &&
        (() => {
          const fim = fimPeriodoPago(s);
          return Boolean(fim && fim.getTime() > agora.getTime());
        })(),
    )
    .sort((a, b) => {
      const ta = (a.canceladaEm ?? a.criadaEm).getTime();
      const tb = (b.canceladaEm ?? b.criadaEm).getTime();
      return tb - ta;
    })[0];

  if (!canceladaComAcesso) return null;
  const desde =
    canceladaComAcesso.canceladaEm ?? canceladaComAcesso.criadaEm;

  const novas = subscriptions
    .filter(
      (s) =>
        s.id !== canceladaComAcesso.id &&
        !ehPlanoTrialNome(s.plan.nome) &&
        (s.status === SubscriptionStatus.PENDENTE ||
          s.status === SubscriptionStatus.ATIVA) &&
        s.criadaEm.getTime() >= desde.getTime() &&
        Boolean(
          s.mpPreapprovalId?.trim() ||
            s.mpPaymentId?.trim() ||
            s.acessoProvisorioAte,
        ),
    )
    .sort((a, b) => b.criadaEm.getTime() - a.criadaEm.getTime());

  return novas[0] ?? null;
}

/** Conta mínima para alinhar prioridade com `estadoContaCanonico`. */
export type ContaParaSelecaoPlano = {
  status?: string;
  trialExpiraEm?: Date | null;
};

/**
 * Identifica qual subscription mostrar (timeline / histórico / foco de
 * reconciliação). Prioridade alinhada a `estadoContaCanonico`.
 *
 * NÃO use `.modo` para decidir estado da UI — derive de
 * `estadoCanonicoParaModoExibicao(estadoContaCanonico(...).estado)`.
 * Preferir `assinaturaParaEstadoCanonico` quando o estado canônico já existe.
 *
 * Flags `temAcessoGeral` / `temAcessoDominio`: usar `estadoContaCanonico`.
 */
export function selecionarAssinaturaParaExibicao<T extends SubscriptionAcesso>(
  subscriptions: T[],
  agora: Date = new Date(),
  conta?: ContaParaSelecaoPlano,
): SelecaoPlanoExibicao<T> {
  const jaTevePagamentoAcreditado =
    contaTevePagamentoAcreditado(subscriptions);

  const ativaPaga = encontrarAssinaturaAtivaPaga(subscriptions);
  if (ativaPaga) {
    return {
      assinatura: ativaPaga,
      modo: "ativo",
      acessoAte: fimPeriodoPago(ativaPaga),
      acessoProvisorioAte: null,
      jaTevePagamentoAcreditado,
    };
  }

  const ultimaAcreditada =
    encontrarUltimaAssinaturaAcreditadaEncerrada(subscriptions);
  if (ultimaAcreditada && periodoPagoAindaVigente(ultimaAcreditada, agora)) {
    return {
      assinatura: ultimaAcreditada,
      modo: "cancelado_com_acesso",
      acessoAte: fimPeriodoPago(ultimaAcreditada),
      acessoProvisorioAte: null,
      jaTevePagamentoAcreditado: true,
    };
  }

  // Pagamento em andamento vence TRIAL na exibição (acesso do trial é flag
  // em estadoContaCanonico, não no modo).
  const recusada = encontrarAssinaturaRecusada(subscriptions);
  if (recusada) {
    return {
      assinatura: recusada,
      modo: "recusado",
      acessoAte: null,
      acessoProvisorioAte: null,
      jaTevePagamentoAcreditado,
    };
  }

  const provisoria = encontrarAssinaturaAcessoProvisorio(subscriptions, agora);
  if (provisoria) {
    return {
      assinatura: provisoria,
      modo: "acesso_provisorio",
      acessoAte: null,
      acessoProvisorioAte: provisoria.acessoProvisorioAte ?? null,
      jaTevePagamentoAcreditado,
    };
  }

  const aguardandoPix = encontrarAssinaturaAguardandoPix(subscriptions);
  if (aguardandoPix) {
    return {
      assinatura: aguardandoPix,
      modo: "aguardando_pix",
      acessoAte: null,
      acessoProvisorioAte: null,
      jaTevePagamentoAcreditado,
    };
  }

  const aguardandoConfirmacao =
    encontrarAssinaturaAguardandoConfirmacaoCartao(subscriptions);
  if (aguardandoConfirmacao) {
    return {
      assinatura: aguardandoConfirmacao,
      modo: "aguardando_confirmacao",
      acessoAte: null,
      acessoProvisorioAte: null,
      jaTevePagamentoAcreditado,
    };
  }

  // TRIAL só quando não há pagamento em andamento.
  const trialExpiraEm = conta?.trialExpiraEm ?? null;
  const trialContaVigente =
    trialExpiraEm !== null && trialExpiraEm.getTime() > agora.getTime();
  if (!jaTevePagamentoAcreditado) {
    const trial = encontrarAssinaturaTrialAtiva(subscriptions);
    if (trialContaVigente || trial) {
      return {
        assinatura: trial,
        modo: "trial",
        acessoAte: null,
        acessoProvisorioAte: null,
        jaTevePagamentoAcreditado: false,
      };
    }
  }

  if (ultimaAcreditada) {
    return {
      assinatura: ultimaAcreditada,
      modo: "vencido",
      acessoAte: fimPeriodoPago(ultimaAcreditada),
      acessoProvisorioAte: null,
      jaTevePagamentoAcreditado: true,
    };
  }

  return {
    assinatura: null,
    modo: "nenhum_plano",
    acessoAte: null,
    acessoProvisorioAte: null,
    jaTevePagamentoAcreditado,
  };
}

/**
 * Acesso ao tenant (proxy / auth):
 * - ATIVA paga → liberado
 * - Acesso provisório vigente → liberado (não é pagamento confirmado)
 * - Cancelou com período pago ainda vigente → liberado
 * - Período expirado / cancelado sem vigência → bloqueado
 * - Nunca pagou → não bloqueia por este critério (trial/vencido à parte)
 */
export function acessoPagoAindaPermitido(
  subscriptions: SubscriptionAcesso[],
  agora: Date = new Date(),
): boolean {
  if (encontrarAssinaturaAtivaPaga(subscriptions)) {
    return true;
  }

  if (encontrarAssinaturaAcessoProvisorio(subscriptions, agora)) {
    return true;
  }

  const ultima = encontrarUltimaAssinaturaAcreditadaEncerrada(subscriptions);
  if (!ultima) {
    return false;
  }

  return periodoPagoAindaVigente(ultima, agora);
}

/**
 * Gate de acesso às unidades — mesma regra base do proxy/tenant
 * (`acessoPagoAindaPermitido`: ativo pago, provisório vigente ou
 * cancelado-com-período). Trial vigente (modo `trial`) também libera.
 * Recusa / aguardando / vencido / sem plano → bloqueado.
 */
export function contaTemAcessoLiberadoParaUnidades(
  modo: ModoPlanoExibicao,
  subscriptions: SubscriptionAcesso[],
  trialAtivo: boolean,
  agora: Date = new Date(),
): boolean {
  if (acessoPagoAindaPermitido(subscriptions, agora)) {
    return true;
  }
  return modo === "trial" && trialAtivo;
}

/**
 * Conta cancelada (ou ATIVO só com assinatura cancelada) ainda no período pago?
 */
export function contaEmPeriodoPagoAposCancelamento(
  accountStatus: AccountStatus | string,
  subscriptions: SubscriptionAcesso[],
  agora: Date = new Date(),
): boolean {
  if (encontrarAssinaturaAtivaPaga(subscriptions)) {
    return false;
  }
  if (!contaTevePagamentoAcreditado(subscriptions)) {
    return false;
  }
  if (
    accountStatus !== AccountStatus.ATIVO &&
    accountStatus !== AccountStatus.CANCELADO
  ) {
    return false;
  }
  return acessoPagoAindaPermitido(subscriptions, agora);
}

/**
 * Deve o tenant ser tratado como bloqueado por cancelamento?
 * False durante o restante do período já pago.
 */
export function contaBloqueadaPorCancelamento(
  accountStatus: AccountStatus | string,
  subscriptions: SubscriptionAcesso[],
  agora: Date = new Date(),
): boolean {
  if (encontrarAssinaturaAtivaPaga(subscriptions)) {
    return false;
  }

  if (acessoPagoAindaPermitido(subscriptions, agora)) {
    return false;
  }

  if (accountStatus === AccountStatus.CANCELADO) {
    return true;
  }

  // ATIVO sem assinatura paga vigente e com histórico acreditado expirado
  if (
    accountStatus === AccountStatus.ATIVO &&
    contaTevePagamentoAcreditado(subscriptions)
  ) {
    return true;
  }

  return false;
}

export function nomePlanoParaExibicao(
  selecao: Pick<SelecaoPlanoExibicao<SubscriptionAcesso>, "modo" | "assinatura">,
): string {
  if (selecao.modo === "nenhum_plano") {
    return "Nenhum plano ativo";
  }
  if (selecao.modo === "recusado") {
    // Não tratar recusa como plano vigente — só o nome tentado, se houver.
    return selecao.assinatura?.plan.nome ?? "Pagamento pendente";
  }
  if (selecao.modo === "trial") {
    return selecao.assinatura?.plan.nome ?? "Trial";
  }
  if (
    selecao.modo === "acesso_provisorio" ||
    selecao.modo === "aguardando_pix" ||
    selecao.modo === "aguardando_confirmacao" ||
    selecao.modo === "vencido"
  ) {
    return selecao.assinatura?.plan.nome ?? "Plano";
  }
  return selecao.assinatura?.plan.nome ?? "Nenhum plano ativo";
}
