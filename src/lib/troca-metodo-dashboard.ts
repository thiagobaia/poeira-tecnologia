/**
 * Troca de método no Meu Plano — mesmo caminho da rota
 * `/api/dashboard/metodo/trocar` (sem auth; caller autentica).
 */

import {
  MetodoPagamento,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import {
  fimPeriodoPago,
  subscriptionTemPagamentoAcreditado,
} from "@/lib/assinatura-acesso";
import { valorMensalConta } from "@/lib/conta-valor";
import { enviarEmailTrocaMetodoPagamento } from "@/lib/email";
import {
  mensagemErroMp,
  salvarCartaoSemCobrar,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";
import {
  agendarTrocaMetodoParaPix,
  cancelarTrocaMetodoAgendada,
} from "@/lib/troca-metodo-pagamento";

function formatarDataBr(d: Date | null | undefined): string | null {
  if (!d || Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export type TrocaMetodoBody = {
  para?: string;
  acao?: string;
  formData?: Record<string, unknown>;
  deviceSessionId?: string;
};

export type TrocaMetodoResultado =
  | {
      ok: true;
      message: string;
      trocaMetodoAgendadaPara?: "PIX" | "CARTAO" | null;
      cancelado?: boolean;
      preapprovalId?: string | null;
    }
  | { ok: false; error: string; status: number };

export async function executarTrocaMetodoDashboard(
  accountId: string,
  body: TrocaMetodoBody,
): Promise<TrocaMetodoResultado> {
  const acao = (body.acao ?? "").trim().toLowerCase();
  const para = (body.para ?? "").trim().toLowerCase();

  const agora = new Date();
  const [account, subscriptions] = await Promise.all([
    prisma.account.findUnique({
      where: { id: accountId },
      select: {
        email: true,
        nome: true,
        mpCustomerId: true,
        mpCardId: true,
      },
    }),
    prisma.subscription.findMany({
      where: { accountId },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
      take: 30,
    }),
  ]);

  if (!account) {
    return { ok: false, error: "Conta não encontrada.", status: 404 };
  }

  const ativa = subscriptions.find((s) => s.status === SubscriptionStatus.ATIVA);
  const canceladaComAcesso = subscriptions.find(
    (s) =>
      s.status === SubscriptionStatus.CANCELADA &&
      subscriptionTemPagamentoAcreditado(s) &&
      (() => {
        const fim = fimPeriodoPago(s);
        return Boolean(fim && fim.getTime() > agora.getTime());
      })(),
  );
  const subscription = ativa ?? canceladaComAcesso;
  if (!subscription) {
    return {
      ok: false,
      error:
        "Troca de método só está disponível com plano ativo ou cancelado com acesso restante.",
      status: 400,
    };
  }

  if (subscription.upgradeParaPlanoId) {
    return {
      ok: false,
      error:
        "Há um upgrade em andamento. Aguarde a confirmação antes de trocar o método.",
      status: 400,
    };
  }

  const ehAtivo = subscription.status === SubscriptionStatus.ATIVA;
  const renovacao = subscription.proximaCobranca ?? subscription.renovaEm;
  const dataFmt = formatarDataBr(renovacao);

  if (acao === "cancelar") {
    const r = await cancelarTrocaMetodoAgendada({
      subscriptionId: subscription.id,
      accountId,
    });
    if (!r.ok) {
      return { ok: false, error: r.error, status: 400 };
    }
    return {
      ok: true,
      cancelado: true,
      message: "Troca de método cancelada. Tudo continua como estava.",
      trocaMetodoAgendadaPara: null,
    };
  }

  if (para !== "cartao" && para !== "pix") {
    return {
      ok: false,
      error: "Informe para=cartao ou para=pix (ou acao=cancelar).",
      status: 400,
    };
  }

  if (para === "pix") {
    if (subscription.metodoPagamento === MetodoPagamento.PIX) {
      return { ok: false, error: "O método atual já é Pix.", status: 400 };
    }

    await agendarTrocaMetodoParaPix({ subscriptionId: subscription.id });

    try {
      await enviarEmailTrocaMetodoPagamento({
        to: account.email,
        nome: account.nome,
        metodoNovo: "PIX",
        proximaCobranca: renovacao ?? null,
      });
    } catch (err) {
      console.error("[metodo/trocar] email falhou", err);
    }

    const msg = dataFmt
      ? `Na próxima cobrança (${dataFmt}), o pagamento será via Pix. Enquanto isso, seu plano segue ativo.`
      : "Na próxima cobrança, o pagamento será via Pix. Enquanto isso, seu plano segue ativo.";

    return {
      ok: true,
      message: msg,
      trocaMetodoAgendadaPara: "PIX",
    };
  }

  const formData = body.formData;
  const cardTokenId = formData?.token as string | undefined;
  if (!cardTokenId) {
    return { ok: false, error: "Dados do cartão incompletos.", status: 400 };
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://poeira.tech";
  const valorMensal = await valorMensalConta(accountId);
  const deviceSessionId =
    typeof body.deviceSessionId === "string" ? body.deviceSessionId : undefined;

  try {
    const result = await salvarCartaoSemCobrar({
      accountId,
      subscriptionId: subscription.id,
      planoNome: subscription.plan.nome,
      valorMensal: valorMensal.total,
      email: account.email,
      cardTokenId,
      mpCustomerId: account.mpCustomerId,
      mpPreapprovalId: null,
      baseUrl,
      deviceSessionId,
      renovaEm: renovacao,
      criarPreapproval: ehAtivo,
    });

    await prisma.$transaction([
      prisma.account.update({
        where: { id: accountId },
        data: {
          mpCustomerId: result.customerId,
          mpCardId: result.cardId,
        },
      }),
      prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          trocaMetodoAgendadaPara: MetodoPagamento.CARTAO,
          mpCardLastFour: result.cardLastFour,
          mpCardBrand: result.cardBrand,
          ...(result.preapprovalId
            ? { mpPreapprovalId: result.preapprovalId }
            : {}),
        },
      }),
    ]);

    const msg = ehAtivo
      ? dataFmt
        ? `Na próxima cobrança (${dataFmt}), o pagamento será via cartão. Enquanto isso, seu plano segue ativo.`
        : "Na próxima cobrança, o pagamento será via cartão. Enquanto isso, seu plano segue ativo."
      : "Cartão salvo. Ao reativar o plano, a cobrança poderá usar este cartão.";

    return {
      ok: true,
      message: msg,
      trocaMetodoAgendadaPara: "CARTAO",
      preapprovalId: result.preapprovalId ?? null,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        mensagemErroMp(error)?.trim() ||
        "Não foi possível cadastrar o cartão. Tente novamente.",
      status: 502,
    };
  }
}
