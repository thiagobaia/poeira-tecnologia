/**
 * Server-only: aplicar / reverter upgrade e agendar / cancelar downgrade.
 * Nunca importar em Client Components.
 */

import {
  AssinaturaEventoTipo,
  MetodoPagamento,
  PaymentAttemptStatus,
  SubscriptionStatus,
  type Prisma,
} from "@/generated/prisma/client";
import { dadosLimparAcessoProvisorio } from "@/lib/acesso-provisorio";
import { removerAcessoProvisorio } from "@/lib/acesso-provisorio-server";
import { descongelarExtrasCobertosPeloPlano } from "@/lib/congelar-extras";
import { valorMensalConta } from "@/lib/conta-valor";
import {
  atualizarValorAssinaturaRecorrente,
  mensagemErroMp,
  mercadopagoConfigurado,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";
import {
  reavaliarPacotesSuspensos,
  reconciliarPacotes,
} from "@/lib/reconciliacao-pacotes";

/**
 * Após diferença de upgrade acreditada:
 * 1) Se CARTAO + PreApproval: PUT transaction_amount (próximo ciclo no valor novo)
 * 2) Se Pix manual (sem PreApproval): só troca plano — não cria PreApproval
 * 3) limpa upgrade + provisório
 * Não mexe em renovaEm / proximaCobranca / metodoPagamento.
 */
export async function aplicarUpgradeAcreditado(opts: {
  accountId: string;
  subscriptionId: string;
  paymentId?: string | null;
}): Promise<{ aplicou: boolean; planoNome?: string }> {
  const sub = await prisma.subscription.findUnique({
    where: { id: opts.subscriptionId },
    select: {
      id: true,
      accountId: true,
      status: true,
      planId: true,
      upgradeParaPlanoId: true,
      mpPreapprovalId: true,
      metodoPagamento: true,
      upgradeParaPlano: {
        select: {
          id: true,
          nome: true,
          preco: true,
          maxUnidades: true,
          temasLiberados: true,
          paletasLiberadas: true,
          temDominioCustom: true,
        },
      },
    },
  });

  if (!sub || sub.accountId !== opts.accountId) {
    return { aplicou: false };
  }
  if (!sub.upgradeParaPlanoId || !sub.upgradeParaPlano) {
    return { aplicou: false };
  }
  if (sub.status !== SubscriptionStatus.ATIVA) {
    return { aplicou: false };
  }

  // Idempotente: já no plano alvo.
  if (sub.planId === sub.upgradeParaPlanoId) {
    await prisma.subscription.update({
      where: { id: sub.id },
      data: {
        upgradeParaPlanoId: null,
        ...dadosLimparAcessoProvisorio(),
      },
    });
    return { aplicou: true, planoNome: sub.upgradeParaPlano.nome };
  }

  const planoNovo = sub.upgradeParaPlano;

  await prisma.subscription.update({
    where: { id: sub.id },
    data: {
      planId: planoNovo.id,
      precoPagoNoMomento: planoNovo.preco,
      upgradeParaPlanoId: null,
      proximoPlanoId: null,
      ...(opts.paymentId ? { mpPaymentId: opts.paymentId } : {}),
      ...dadosLimparAcessoProvisorio(),
    },
  });

  // Cartão recorrente: PUT no PreApproval existente com o valor cheio novo.
  // Pix manual: não cria PreApproval — próxima mensalidade segue Pix.
  if (
    mercadopagoConfigurado() &&
    sub.mpPreapprovalId &&
    sub.metodoPagamento === MetodoPagamento.CARTAO
  ) {
    try {
      const valorMensal = await valorMensalConta(opts.accountId);
      await atualizarValorAssinaturaRecorrente({
        preapprovalId: sub.mpPreapprovalId,
        valor: valorMensal.total,
        motivo: `Poeira Tecnologia — Plano ${planoNovo.nome}`,
      });
    } catch (err) {
      console.error("[mudanca-plano] sync preapproval após upgrade falhou", {
        accountId: opts.accountId,
        subscriptionId: sub.id,
        mensagem: mensagemErroMp(err),
      });
      // Plano já aplicado no banco; loga e segue (admin pode sincronizar).
    }
  }

  if (opts.paymentId) {
    await prisma.paymentAttempt.updateMany({
      where: {
        subscriptionId: sub.id,
        mpPaymentId: opts.paymentId,
        status: PaymentAttemptStatus.PENDENTE,
      },
      data: {
        status: PaymentAttemptStatus.ACREDITADO,
        mpStatus: "accredited",
        mpStatusDetail: "accredited",
      },
    });
  }

  await reconciliarPacotes(opts.accountId, planoNovo.id);
  await reavaliarPacotesSuspensos(opts.accountId, planoNovo.id);
  await descongelarExtrasCobertosPeloPlano(opts.accountId, planoNovo);

  console.log("[mudanca-plano] upgrade aplicado", {
    accountId: opts.accountId,
    subscriptionId: sub.id,
    plano: planoNovo.nome,
    paymentId: opts.paymentId ?? null,
  });

  return { aplicou: true, planoNome: planoNovo.nome };
}

/** Recusa / expiração do upgrade: não muda plano, limpa intent + provisório. */
export async function reverterUpgradeRecusado(opts: {
  accountId: string;
  subscriptionId: string;
  paymentId?: string | null;
  mpStatus?: string | null;
}): Promise<void> {
  const sub = await prisma.subscription.findUnique({
    where: { id: opts.subscriptionId },
    select: {
      id: true,
      accountId: true,
      upgradeParaPlanoId: true,
    },
  });
  if (!sub || sub.accountId !== opts.accountId) return;
  if (!sub.upgradeParaPlanoId) {
    await removerAcessoProvisorio(opts.subscriptionId);
    return;
  }

  await prisma.subscription.update({
    where: { id: sub.id },
    data: {
      upgradeParaPlanoId: null,
      ...dadosLimparAcessoProvisorio(),
    },
  });

  if (opts.paymentId) {
    await prisma.paymentAttempt.updateMany({
      where: {
        subscriptionId: sub.id,
        OR: [
          { mpPaymentId: opts.paymentId },
          { status: PaymentAttemptStatus.PENDENTE },
        ],
      },
      data: {
        status: PaymentAttemptStatus.RECUSADO,
        ...(opts.mpStatus
          ? { mpStatus: opts.mpStatus, mpStatusDetail: opts.mpStatus }
          : {}),
      },
    });
  } else {
    await prisma.paymentAttempt.updateMany({
      where: {
        subscriptionId: sub.id,
        status: PaymentAttemptStatus.PENDENTE,
      },
      data: {
        status: PaymentAttemptStatus.RECUSADO,
        mpStatus: opts.mpStatus ?? "rejected",
      },
    });
  }

  console.log("[mudanca-plano] upgrade revertido (recusa/expiração)", {
    accountId: opts.accountId,
    subscriptionId: sub.id,
  });
}

/**
 * Efetiva downgrade agendado na renovação acreditada.
 * Chamado quando proximoPlanoId está setado e o payment é da renovação.
 */
export async function efetivarDowngradeNaRenovacao(opts: {
  accountId: string;
  subscriptionId: string;
}): Promise<{ efetivou: boolean; planoNome?: string }> {
  const sub = await prisma.subscription.findUnique({
    where: { id: opts.subscriptionId },
    select: {
      id: true,
      accountId: true,
      status: true,
      proximoPlanoId: true,
      proximoPlano: {
        select: {
          id: true,
          nome: true,
          preco: true,
          maxUnidades: true,
          temasLiberados: true,
          paletasLiberadas: true,
          temDominioCustom: true,
        },
      },
    },
  });

  if (!sub || sub.accountId !== opts.accountId) {
    return { efetivou: false };
  }
  if (!sub.proximoPlanoId || !sub.proximoPlano) {
    return { efetivou: false };
  }
  if (sub.status !== SubscriptionStatus.ATIVA) {
    return { efetivou: false };
  }

  const plano = sub.proximoPlano;

  await prisma.subscription.update({
    where: { id: sub.id },
    data: {
      planId: plano.id,
      precoPagoNoMomento: plano.preco,
      proximoPlanoId: null,
    },
  });

  await reconciliarPacotes(opts.accountId, plano.id);
  await reavaliarPacotesSuspensos(opts.accountId, plano.id);
  await descongelarExtrasCobertosPeloPlano(opts.accountId, plano);

  console.log("[mudanca-plano] downgrade efetivado na renovação", {
    accountId: opts.accountId,
    subscriptionId: sub.id,
    plano: plano.nome,
  });

  return { efetivou: true, planoNome: plano.nome };
}

/**
 * Agenda downgrade: grava proximoPlanoId + PUT só do VALOR no PreApproval (cartão).
 * Não desativa a recorrência — a cobrança na renovação continua ativa no valor novo.
 * proximoPlanoId só é limpo em: efetivarDowngradeNaRenovacao (sucesso),
 * cancelarDowngradeAgendado, ou falha deste PUT (rollback).
 */
export async function agendarDowngrade(opts: {
  accountId: string;
  subscriptionId: string;
  planoNovoId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const [sub, planoNovo] = await Promise.all([
    prisma.subscription.findUnique({
      where: { id: opts.subscriptionId },
      select: {
        id: true,
        accountId: true,
        status: true,
        planId: true,
        mpPreapprovalId: true,
        metodoPagamento: true,
        upgradeParaPlanoId: true,
        plan: { select: { preco: true, nome: true } },
      },
    }),
    prisma.plan.findUnique({
      where: { id: opts.planoNovoId },
      select: { id: true, nome: true, preco: true, ativo: true, oculto: true },
    }),
  ]);

  if (!sub || sub.accountId !== opts.accountId) {
    return { ok: false, error: "Assinatura não encontrada." };
  }
  if (sub.status !== SubscriptionStatus.ATIVA) {
    return { ok: false, error: "Só é possível agendar downgrade com plano ativo." };
  }
  if (sub.upgradeParaPlanoId) {
    return {
      ok: false,
      error: "Há um upgrade em processamento. Aguarde a confirmação.",
    };
  }
  if (!planoNovo || !planoNovo.ativo || planoNovo.oculto) {
    return { ok: false, error: "Plano não disponível." };
  }
  if (Number(planoNovo.preco) >= Number(sub.plan.preco)) {
    return { ok: false, error: "O plano escolhido não é um downgrade." };
  }
  if (planoNovo.id === sub.planId) {
    return { ok: false, error: "Este já é o seu plano atual." };
  }

  await prisma.subscription.update({
    where: { id: sub.id },
    data: { proximoPlanoId: planoNovo.id },
  });

  if (
    mercadopagoConfigurado() &&
    sub.mpPreapprovalId &&
    sub.metodoPagamento === MetodoPagamento.CARTAO
  ) {
    try {
      // Valor projetado: plano novo + pacotes atuais.
      const pacotes = await prisma.accountPacote.findMany({
        where: {
          accountId: opts.accountId,
          ativo: true,
          suspensoPorPlano: false,
        },
        include: { pacote: true },
      });
      const precoPacotes = pacotes
        .filter((ap) => ap.pacote.ativo)
        .reduce(
          (s, ap) => s + Number(ap.pacote.preco) * Math.max(1, ap.quantidade),
          0,
        );
      const total = Number(planoNovo.preco) + precoPacotes;
      await atualizarValorAssinaturaRecorrente({
        preapprovalId: sub.mpPreapprovalId,
        valor: total,
        motivo: `Poeira Tecnologia — Plano ${planoNovo.nome} (a partir do próximo ciclo)`,
      });
    } catch (err) {
      // Reverte intenção se o MP falhar.
      await prisma.subscription.update({
        where: { id: sub.id },
        data: { proximoPlanoId: null },
      });
      return {
        ok: false,
        error:
          mensagemErroMp(err)?.trim() ||
          "Não foi possível agendar o downgrade no Mercado Pago.",
      };
    }
  }

  await prisma.assinaturaEvento.create({
    data: {
      subscriptionId: sub.id,
      accountId: opts.accountId,
      tipo: AssinaturaEventoTipo.DOWNGRADE_AGENDADO,
      dadosEmJson: {
        planoAnteriorNome: sub.plan.nome,
        planoNovoNome: planoNovo.nome,
        planoAnteriorId: sub.planId,
        planoNovoId: planoNovo.id,
      } as Prisma.InputJsonValue,
    },
  });

  return { ok: true };
}

/** Cancela downgrade agendado e reverte PUT do PreApproval ao valor atual. */
export async function cancelarDowngradeAgendado(opts: {
  accountId: string;
  subscriptionId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const sub = await prisma.subscription.findUnique({
    where: { id: opts.subscriptionId },
    select: {
      id: true,
      accountId: true,
      proximoPlanoId: true,
      mpPreapprovalId: true,
      metodoPagamento: true,
      plan: { select: { nome: true } },
      proximoPlano: { select: { id: true, nome: true } },
    },
  });

  if (!sub || sub.accountId !== opts.accountId) {
    return { ok: false, error: "Assinatura não encontrada." };
  }
  if (!sub.proximoPlanoId || !sub.proximoPlano) {
    return { ok: false, error: "Não há mudança agendada." };
  }

  const planoNovoNome = sub.proximoPlano.nome;
  const planoNovoId = sub.proximoPlano.id;

  await prisma.subscription.update({
    where: { id: sub.id },
    data: { proximoPlanoId: null },
  });

  await prisma.assinaturaEvento.create({
    data: {
      subscriptionId: sub.id,
      accountId: opts.accountId,
      tipo: AssinaturaEventoTipo.DOWNGRADE_CANCELADO,
      dadosEmJson: {
        planoAnteriorNome: sub.plan.nome,
        planoNovoNome,
        planoNovoId,
      } as Prisma.InputJsonValue,
    },
  });

  if (
    mercadopagoConfigurado() &&
    sub.mpPreapprovalId &&
    sub.metodoPagamento === MetodoPagamento.CARTAO
  ) {
    try {
      const valorMensal = await valorMensalConta(opts.accountId);
      await atualizarValorAssinaturaRecorrente({
        preapprovalId: sub.mpPreapprovalId,
        valor: valorMensal.total,
        motivo: `Poeira Tecnologia — Plano ${sub.plan.nome}`,
      });
    } catch (err) {
      console.error("[mudanca-plano] reverter PUT preapproval falhou", {
        accountId: opts.accountId,
        mensagem: mensagemErroMp(err),
      });
      return {
        ok: false,
        error:
          mensagemErroMp(err)?.trim() ||
          "Mudança cancelada no banco, mas falhou ao sincronizar o Mercado Pago.",
      };
    }
  }

  return { ok: true };
}
