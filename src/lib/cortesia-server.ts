/**
 * Conceder cortesia (Admin) para PLANO / PACOTE / FERRAMENTA / SERVIÇO.
 * Todas as cortesias são isenções reais: nenhum registro monetário é gerado
 * (valor 0 ou próxima cobrança adiada), preservando MRR/receita.
 */

import {
  AssinaturaEventoTipo,
  OrigemPacote,
  SubscriptionStatus,
  TipoCortesia,
  type Prisma,
} from "@/generated/prisma/client";
import {
  calcularProximaCobrancaCortesia,
  cortesiaAindaVigente,
} from "@/lib/cortesia";
import { logErro, logInfo, mensagemErroSegura } from "@/lib/log-estruturado";
import {
  adiarPreapprovalParaData,
  definirStatusPreapprovalMp,
  mercadopagoConfigurado,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";

export type AplicarCortesiaPlanoResultado =
  | {
      ok: true;
      tipo: TipoCortesia;
      proximaCobranca: Date;
      meses: number;
      preapprovalPausado: boolean;
    }
  | { ok: false; error: string };

export async function aplicarCortesiaAssinatura(opts: {
  subscriptionId: string;
  meses: number;
  motivo: string | null;
  aplicadoPor: string;
}): Promise<AplicarCortesiaPlanoResultado> {
  const meses = Math.floor(opts.meses);
  if (!Number.isFinite(meses) || meses < 1 || meses > 24) {
    return { ok: false, error: "Informe de 1 a 24 meses de cortesia." };
  }

  const sub = await prisma.subscription.findUnique({
    where: { id: opts.subscriptionId },
    select: {
      id: true,
      accountId: true,
      status: true,
      mpPreapprovalId: true,
      metodoPagamento: true,
      proximaCobranca: true,
      renovaEm: true,
      cortesiaAte: true,
      precoPagoNoMomento: true,
      plan: { select: { id: true, nome: true, preco: true } },
    },
  });

  if (!sub) {
    return { ok: false, error: "Assinatura não encontrada." };
  }
  if (sub.status !== SubscriptionStatus.ATIVA) {
    return { ok: false, error: "Só é possível dar cortesia em assinatura ativa." };
  }

  const agora = new Date();
  const baseAtual = sub.proximaCobranca ?? sub.renovaEm ?? null;
  const pisoCortesia =
    cortesiaAindaVigente(sub.cortesiaAte, agora) && sub.cortesiaAte
      ? sub.cortesiaAte
      : baseAtual;
  const proximaNova = calcularProximaCobrancaCortesia(pisoCortesia, meses, agora);

  let preapprovalPausado = false;
  const preapprovalId = sub.mpPreapprovalId?.trim() ?? "";
  if (preapprovalId && mercadopagoConfigurado()) {
    try {
      const adiado = await adiarPreapprovalParaData({
        preapprovalId,
        startDateIso: proximaNova.toISOString(),
        valorMensal: Number(sub.precoPagoNoMomento),
      });
      preapprovalPausado = adiado.modo === "paused";
    } catch (err) {
      logErro("cortesia.mp_falhou", {
        subscriptionId: sub.id,
        erro: mensagemErroSegura(err),
      });
      return {
        ok: false,
        error:
          "Não foi possível adiar a cobrança no Mercado Pago. Tente de novo.",
      };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.subscription.update({
      where: { id: sub.id },
      data: {
        proximaCobranca: proximaNova,
        renovaEm: proximaNova,
        cortesiaAte: proximaNova,
      },
    });

    await tx.cortesia.create({
      data: {
        tipo: TipoCortesia.PLANO,
        subscriptionId: sub.id,
        accountId: sub.accountId,
        itemId: sub.plan.id,
        itemNome: sub.plan.nome,
        valorIsentado: sub.precoPagoNoMomento,
        meses,
        motivo: opts.motivo,
        aplicadoPor: opts.aplicadoPor,
        proximaCobrancaAnterior: baseAtual,
        proximaCobrancaNova: proximaNova,
        preapprovalPausado,
      },
    });

    await tx.assinaturaEvento.create({
      data: {
        subscriptionId: sub.id,
        accountId: sub.accountId,
        tipo: AssinaturaEventoTipo.CORTESIA_APLICADA,
        dadosEmJson: {
          meses,
          motivo: opts.motivo,
          aplicadoPor: opts.aplicadoPor,
          proximaCobrancaNova: proximaNova.toISOString(),
          preapprovalPausado,
        } as Prisma.InputJsonValue,
      },
    });
  });

  logInfo("cortesia.aplicada", {
    tipo: "PLANO",
    subscriptionId: sub.id,
    accountId: sub.accountId,
    meses,
    aplicadoPor: opts.aplicadoPor,
    preapprovalPausado,
  });

  return {
    ok: true,
    tipo: TipoCortesia.PLANO,
    proximaCobranca: proximaNova,
    meses,
    preapprovalPausado,
  };
}

export type AplicarCortesiaGenericaResultado =
  | { ok: true; tipo: TipoCortesia; cortesiaId: string; itemNome: string }
  | { ok: false; error: string };

/** Cortesia de PACOTE: cria AccountPacote MANUAL, sem cobrança. */
export async function aplicarCortesiaPacote(opts: {
  accountId: string;
  pacoteId: string;
  quantidade: number;
  motivo: string | null;
  aplicadoPor: string;
}): Promise<AplicarCortesiaGenericaResultado> {
  const quantidade = Math.max(1, Math.floor(opts.quantidade || 1));

  const [conta, pacote] = await Promise.all([
    prisma.account.findUnique({
      where: { id: opts.accountId },
      select: { id: true },
    }),
    prisma.pacote.findUnique({
      where: { id: opts.pacoteId },
      select: { id: true, nome: true, preco: true, ativo: true },
    }),
  ]);

  if (!conta) return { ok: false, error: "Conta não encontrada." };
  if (!pacote) return { ok: false, error: "Pacote não encontrado." };
  if (!pacote.ativo)
    return { ok: false, error: "Este pacote está inativo — reative antes de dar cortesia." };

  const cortesia = await prisma.$transaction(async (tx) => {
    const existente = await tx.accountPacote.findUnique({
      where: {
        accountId_pacoteId: {
          accountId: conta.id,
          pacoteId: pacote.id,
        },
      },
      select: { id: true, quantidade: true, ativo: true },
    });

    if (existente) {
      await tx.accountPacote.update({
        where: { id: existente.id },
        data: {
          ativo: true,
          suspensoPorPlano: false,
          cancelamentoAgendadoEm: null,
          quantidadeCancelamentoAgendada: null,
          quantidade: Math.max(existente.quantidade, quantidade),
          origem: OrigemPacote.MANUAL,
        },
      });
    } else {
      await tx.accountPacote.create({
        data: {
          accountId: conta.id,
          pacoteId: pacote.id,
          origem: OrigemPacote.MANUAL,
          ativo: true,
          quantidade,
        },
      });
    }

    return tx.cortesia.create({
      data: {
        tipo: TipoCortesia.PACOTE,
        accountId: conta.id,
        subscriptionId: null,
        itemId: pacote.id,
        itemNome: pacote.nome,
        valorIsentado: pacote.preco,
        meses: 0,
        motivo: opts.motivo,
        aplicadoPor: opts.aplicadoPor,
      },
      select: { id: true },
    });
  });

  logInfo("cortesia.aplicada", {
    tipo: "PACOTE",
    accountId: conta.id,
    pacoteId: pacote.id,
    quantidade,
    aplicadoPor: opts.aplicadoPor,
  });

  return {
    ok: true,
    tipo: TipoCortesia.PACOTE,
    cortesiaId: cortesia.id,
    itemNome: pacote.nome,
  };
}

/** Cortesia de FERRAMENTA: CompraFerramenta com valor 0 (acesso vitalício). */
export async function aplicarCortesiaFerramenta(opts: {
  accountId: string;
  ferramentaId: string;
  motivo: string | null;
  aplicadoPor: string;
}): Promise<AplicarCortesiaGenericaResultado> {
  const [conta, ferramenta] = await Promise.all([
    prisma.account.findUnique({
      where: { id: opts.accountId },
      select: { id: true },
    }),
    prisma.ferramenta.findUnique({
      where: { id: opts.ferramentaId },
      select: { id: true, nome: true, preco: true, ativa: true },
    }),
  ]);

  if (!conta) return { ok: false, error: "Conta não encontrada." };
  if (!ferramenta) return { ok: false, error: "Ferramenta não encontrada." };
  if (!ferramenta.ativa)
    return { ok: false, error: "Esta ferramenta está inativa — reative antes de dar cortesia." };

  const jaTem = await prisma.compraFerramenta.findFirst({
    where: {
      accountId: conta.id,
      ferramentaId: ferramenta.id,
      status: "PAGO",
    },
    select: { id: true },
  });

  const cortesia = await prisma.$transaction(async (tx) => {
    if (!jaTem) {
      await tx.compraFerramenta.create({
        data: {
          accountId: conta.id,
          ferramentaId: ferramenta.id,
          valorPago: 0,
          metodoPagamento: "CORTESIA",
          status: "PAGO",
        },
      });
    }

    return tx.cortesia.create({
      data: {
        tipo: TipoCortesia.FERRAMENTA,
        accountId: conta.id,
        subscriptionId: null,
        itemId: ferramenta.id,
        itemNome: ferramenta.nome,
        valorIsentado: ferramenta.preco,
        meses: 0,
        motivo: opts.motivo,
        aplicadoPor: opts.aplicadoPor,
      },
      select: { id: true },
    });
  });

  logInfo("cortesia.aplicada", {
    tipo: "FERRAMENTA",
    accountId: conta.id,
    ferramentaId: ferramenta.id,
    reaproveitouCompraExistente: Boolean(jaTem),
    aplicadoPor: opts.aplicadoPor,
  });

  return {
    ok: true,
    tipo: TipoCortesia.FERRAMENTA,
    cortesiaId: cortesia.id,
    itemNome: ferramenta.nome,
  };
}

/** Cortesia de SERVIÇO: cria ContratoServico com valor 0, status ATIVO. */
export async function aplicarCortesiaServico(opts: {
  accountId: string;
  servicoId: string;
  descricao: string | null;
  motivo: string | null;
  aplicadoPor: string;
}): Promise<AplicarCortesiaGenericaResultado> {
  const [conta, servico] = await Promise.all([
    prisma.account.findUnique({
      where: { id: opts.accountId },
      select: { id: true },
    }),
    prisma.servicoPlataforma.findUnique({
      where: { id: opts.servicoId },
      select: { id: true, nome: true, ativo: true },
    }),
  ]);

  if (!conta) return { ok: false, error: "Conta não encontrada." };
  if (!servico) return { ok: false, error: "Serviço não encontrado." };
  if (!servico.ativo)
    return { ok: false, error: "Este serviço está inativo — reative antes de dar cortesia." };

  const descricaoFinal =
    opts.descricao?.trim() ||
    (opts.motivo ? `Cortesia: ${opts.motivo}` : "Cortesia concedida pelo Admin.");

  const cortesia = await prisma.$transaction(async (tx) => {
    await tx.contratoServico.create({
      data: {
        accountId: conta.id,
        servicoId: servico.id,
        tipo: "CORTESIA",
        valor: 0,
        status: "ATIVO",
        descricao: descricaoFinal,
      },
    });

    return tx.cortesia.create({
      data: {
        tipo: TipoCortesia.SERVICO,
        accountId: conta.id,
        subscriptionId: null,
        itemId: servico.id,
        itemNome: servico.nome,
        valorIsentado: null,
        meses: 0,
        motivo: opts.motivo,
        aplicadoPor: opts.aplicadoPor,
      },
      select: { id: true },
    });
  });

  logInfo("cortesia.aplicada", {
    tipo: "SERVICO",
    accountId: conta.id,
    servicoId: servico.id,
    aplicadoPor: opts.aplicadoPor,
  });

  return {
    ok: true,
    tipo: TipoCortesia.SERVICO,
    cortesiaId: cortesia.id,
    itemNome: servico.nome,
  };
}

/** Retoma PreApprovals pausados cuja cortesia já venceu. */
export async function retomarPreapprovalsPosCortesia(): Promise<{
  candidatos: number;
  retomados: number;
  erros: number;
}> {
  const agora = new Date();
  const pendentes = await prisma.cortesia.findMany({
    where: {
      tipo: TipoCortesia.PLANO,
      preapprovalPausado: true,
      preapprovalRetomadoEm: null,
      proximaCobrancaNova: { lte: agora },
    },
    select: {
      id: true,
      subscription: {
        select: {
          id: true,
          mpPreapprovalId: true,
          status: true,
        },
      },
    },
    take: 40,
  });

  let retomados = 0;
  let erros = 0;
  for (const item of pendentes) {
    const paId = item.subscription?.mpPreapprovalId?.trim() ?? "";
    if (
      !paId ||
      item.subscription?.status !== SubscriptionStatus.ATIVA ||
      !mercadopagoConfigurado()
    ) {
      await prisma.cortesia.update({
        where: { id: item.id },
        data: { preapprovalRetomadoEm: agora },
      });
      continue;
    }
    try {
      await definirStatusPreapprovalMp(paId, "authorized");
      await prisma.cortesia.update({
        where: { id: item.id },
        data: { preapprovalRetomadoEm: agora },
      });
      retomados += 1;
    } catch (err) {
      erros += 1;
      logErro("cortesia.retomar_falhou", {
        cortesiaId: item.id,
        erro: mensagemErroSegura(err),
      });
    }
  }

  return { candidatos: pendentes.length, retomados, erros };
}
