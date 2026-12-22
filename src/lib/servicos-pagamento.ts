import {
  montarExternalRefServico,
  parseExternalRefServico,
  statusContratoDePaymentMp,
  statusContratoDePreapprovalMp,
} from "@/lib/servicos-plataforma";
import { notificarAdmin } from "@/lib/admin-notificacoes";
import { gerarComissaoAfiliado } from "@/lib/afiliado-comissao";
import { getBaseUrl } from "@/lib/email";
import { formatarMoeda } from "@/lib/format";
import {
  montarPayerPreferencia,
  type ContaMpPayer,
} from "@/lib/mp-payer";
import { preapproval, preference } from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";

export async function aplicarStatusContratoPorPayment(opts: {
  paymentId: string;
  status?: string | null;
  statusDetail?: string | null;
  externalReference?: string | null;
}): Promise<boolean> {
  const contratoIdFromRef = parseExternalRefServico(opts.externalReference);
  const contrato = contratoIdFromRef
    ? await prisma.contratoServico.findUnique({ where: { id: contratoIdFromRef } })
    : await prisma.contratoServico.findFirst({
        where: { mpPaymentId: opts.paymentId },
      });
  if (!contrato) return false;

  const novo = statusContratoDePaymentMp({
    status: opts.status,
    statusDetail: opts.statusDetail,
  });

  await prisma.contratoServico.update({
    where: { id: contrato.id },
    data: {
      mpPaymentId: opts.paymentId,
      status: contrato.status === "CONCLUIDO" ? contrato.status : novo,
    },
  });
  if (novo === "ATIVO" && contrato.status !== "ATIVO" && contrato.status !== "CONCLUIDO") {
    await gerarComissaoServicoSeHouver(contrato.id, contrato.accountId, contrato.valor);
    await notificarContratoServico(contrato.id);
  }
  return true;
}

export async function aplicarStatusContratoPorPreapproval(opts: {
  preapprovalId: string;
  status?: string | null;
  nextPaymentDate?: string | null;
  externalReference?: string | null;
}): Promise<boolean> {
  const contratoIdFromRef = parseExternalRefServico(opts.externalReference);
  const contrato = contratoIdFromRef
    ? await prisma.contratoServico.findUnique({ where: { id: contratoIdFromRef } })
    : await prisma.contratoServico.findFirst({
        where: { mpPreapprovalId: opts.preapprovalId },
      });
  if (!contrato) return false;

  const novo = statusContratoDePreapprovalMp(opts.status);
  const proxima = opts.nextPaymentDate ? new Date(opts.nextPaymentDate) : undefined;

  await prisma.contratoServico.update({
    where: { id: contrato.id },
    data: {
      mpPreapprovalId: opts.preapprovalId,
      status: contrato.status === "CONCLUIDO" ? contrato.status : novo,
      ...(proxima && !Number.isNaN(proxima.getTime())
        ? { proximaCobranca: proxima }
        : {}),
    },
  });
  if (novo === "ATIVO" && contrato.status !== "ATIVO" && contrato.status !== "CONCLUIDO") {
    await gerarComissaoServicoSeHouver(contrato.id, contrato.accountId, contrato.valor);
    await notificarContratoServico(contrato.id);
  }
  return true;
}

async function gerarComissaoServicoSeHouver(
  contratoId: string,
  accountId: string,
  valor: { toString(): string } | number | null,
) {
  if (valor == null || Number(valor) <= 0) return;
  try {
    const agora = new Date();
    await gerarComissaoAfiliado({
      accountId,
      tipoOrigem: "SERVICO",
      origemId: contratoId,
      valorPago: Number(valor),
      mesReferencia: agora.getMonth() + 1,
      anoReferencia: agora.getFullYear(),
    });
  } catch (err) {
    console.error("[comissao:servico]", err);
  }
}

async function notificarContratoServico(contratoId: string) {
  try {
    const contrato = await prisma.contratoServico.findUnique({
      where: { id: contratoId },
      select: {
        valor: true,
        servico: { select: { nome: true } },
        account: { select: { nome: true } },
      },
    });
    if (!contrato) return;
    const valor =
      contrato.valor != null && Number(contrato.valor) > 0
        ? ` · ${formatarMoeda(Number(contrato.valor))}`
        : "";
    await notificarAdmin({
      tipo: "CONTRATO_SERVICO",
      titulo: `Serviço contratado: ${contrato.servico.nome} por ${contrato.account.nome}${valor}`,
      url: "/admin/financeiro/transacoes",
      chave: `contrato-servico:${contratoId}`,
    });
  } catch (err) {
    console.error("[admin-notificacao:servico]", err);
  }
}

export async function gerarLinkCobrancaContrato(opts: {
  contratoId: string;
  conta: ContaMpPayer;
  servicoNome: string;
  valor: number;
  tipo: "AVULSO" | "RECORRENTE";
}): Promise<{ link: string; preferenceId?: string; preapprovalId?: string }> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? getBaseUrl();
  const back = `${baseUrl}/conta/servicos`;
  const external_reference = montarExternalRefServico(opts.contratoId);
  const title = `Poeira Tecnologia — ${opts.servicoNome}`;

  if (opts.tipo === "AVULSO") {
    const result = await preference.create({
      body: {
        items: [
          {
            id: opts.contratoId,
            title,
            description: `Serviço sob demanda — ${opts.servicoNome}`,
            quantity: 1,
            unit_price: opts.valor,
            currency_id: "BRL",
          },
        ],
        payer: montarPayerPreferencia(opts.conta),
        external_reference,
        back_urls: {
          success: back,
          failure: back,
          pending: back,
        },
        auto_return: "approved",
        notification_url: `${baseUrl}/api/webhooks/mercadopago`,
      },
    });
    const link = result.init_point ?? result.sandbox_init_point;
    if (!link) throw new Error("Mercado Pago não devolveu o link de pagamento.");
    await prisma.contratoServico.update({
      where: { id: opts.contratoId },
      data: {
        mpPreferenceId: result.id != null ? String(result.id) : undefined,
        linkPagamento: link,
      },
    });
    return { link, preferenceId: result.id != null ? String(result.id) : undefined };
  }

  const result = await preapproval.create({
    body: {
      reason: title,
      external_reference,
      payer_email: opts.conta.email,
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        transaction_amount: opts.valor,
        currency_id: "BRL",
      },
      back_url: back,
      status: "pending",
    },
  });

  const link =
    (result as { init_point?: string; sandbox_init_point?: string }).init_point ??
    (result as { sandbox_init_point?: string }).sandbox_init_point;
  if (!link) throw new Error("Mercado Pago não devolveu o link da recorrência.");

  await prisma.contratoServico.update({
    where: { id: opts.contratoId },
    data: {
      mpPreapprovalId: result.id != null ? String(result.id) : undefined,
      linkPagamento: link,
    },
  });
  return {
    link,
    preapprovalId: result.id != null ? String(result.id) : undefined,
  };
}
