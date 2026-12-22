import { Prisma } from "@/generated/prisma/client";
import { notificarAdmin } from "@/lib/admin-notificacoes";
import { gerarComissaoAfiliado } from "@/lib/afiliado-comissao";
import { formatarMoeda } from "@/lib/format";
import {
  montarExternalRefFerramenta,
  statusCompraFerramentaDeMp,
} from "@/lib/ferramentas";
import { payment } from "@/lib/mercadopago";
import {
  type ContaMpPayer,
  montarAdditionalInfo,
  montarPayerPagamento,
  mpDeviceRequestOptions,
} from "@/lib/mp-payer";
import { extrairPixQrDoPayment, type PixQrData } from "@/lib/mp-pix";
import { prisma } from "@/lib/prisma";

export type ResultadoPagamentoFerramenta = {
  compraId: string;
  status: "PENDENTE" | "PAGO" | "CANCELADO";
  paymentId?: string;
  pix?: PixQrData | null;
};

function soDigitos(valor: unknown): string {
  return typeof valor === "string" ? valor.replace(/\D/g, "") : "";
}

/** Sino do Admin — idempotente por compra (webhook e retorno síncrono podem chegar juntos). */
async function notificarVendaFerramenta(compraId: string) {
  try {
    const compra = await prisma.compraFerramenta.findUnique({
      where: { id: compraId },
      select: {
        valorPago: true,
        metodoPagamento: true,
        ferramenta: { select: { nome: true } },
        account: { select: { nome: true } },
      },
    });
    if (!compra) return;
    const gratuita = compra.metodoPagamento === "GRATUITO";
    // Cortesia é concedida pelo próprio Admin — não notifica.
    if (!gratuita && Number(compra.valorPago) <= 0) return;
    await notificarAdmin({
      tipo: "COMPRA_FERRAMENTA",
      titulo: gratuita
        ? `Ferramenta obtida: ${compra.ferramenta.nome} por ${compra.account.nome} · Gratuito`
        : `Ferramenta vendida: ${compra.ferramenta.nome} por ${compra.account.nome} · ${formatarMoeda(Number(compra.valorPago))}`,
      url: "/admin/financeiro/transacoes",
      chave: `compra-ferramenta:${compraId}`,
    });
  } catch (err) {
    console.error("[admin-notificacao:ferramenta]", err);
  }
}

export async function concederFerramentaGratuita(opts: {
  accountId: string;
  ferramentaId: string;
}): Promise<{ compraId: string; jaTinha: boolean }> {
  const existente = await prisma.compraFerramenta.findFirst({
    where: {
      accountId: opts.accountId,
      ferramentaId: opts.ferramentaId,
      status: "PAGO",
    },
    select: { id: true },
  });
  if (existente) {
    return { compraId: existente.id, jaTinha: true };
  }

  const compra = await prisma.compraFerramenta.create({
    data: {
      accountId: opts.accountId,
      ferramentaId: opts.ferramentaId,
      valorPago: 0,
      metodoPagamento: "GRATUITO",
      status: "PAGO",
    },
    select: { id: true },
  });
  await notificarVendaFerramenta(compra.id);
  return { compraId: compra.id, jaTinha: false };
}

export async function criarOuReutilizarCompraPendente(opts: {
  accountId: string;
  ferramentaId: string;
  valor: Prisma.Decimal | number;
  metodo: "PIX" | "CARTAO";
}) {
  const existente = await prisma.compraFerramenta.findFirst({
    where: {
      accountId: opts.accountId,
      ferramentaId: opts.ferramentaId,
      status: "PAGO",
    },
    select: { id: true },
  });
  if (existente) {
    return { jaPaga: true as const, compraId: existente.id };
  }

  const pendente = await prisma.compraFerramenta.findFirst({
    where: {
      accountId: opts.accountId,
      ferramentaId: opts.ferramentaId,
      status: "PENDENTE",
      metodoPagamento: opts.metodo,
    },
    orderBy: { criadoEm: "desc" },
    select: { id: true },
  });
  if (pendente) {
    return { jaPaga: false as const, compraId: pendente.id };
  }

  const compra = await prisma.compraFerramenta.create({
    data: {
      accountId: opts.accountId,
      ferramentaId: opts.ferramentaId,
      valorPago: opts.valor,
      metodoPagamento: opts.metodo,
      status: "PENDENTE",
    },
    select: { id: true },
  });
  return { jaPaga: false as const, compraId: compra.id };
}

export async function aplicarStatusCompraFerramentaPorPayment(opts: {
  paymentId: string;
  status?: string | null;
  statusDetail?: string | null;
  externalReference?: string | null;
}): Promise<boolean> {
  const { parseExternalRefFerramenta } = await import("@/lib/ferramentas");
  const compraIdFromRef = parseExternalRefFerramenta(opts.externalReference);

  const compra = compraIdFromRef
    ? await prisma.compraFerramenta.findUnique({
        where: { id: compraIdFromRef },
      })
    : await prisma.compraFerramenta.findFirst({
        where: { mpPaymentId: opts.paymentId },
      });

  if (!compra) return false;

  const novo = statusCompraFerramentaDeMp({
    status: opts.status,
    statusDetail: opts.statusDetail,
  });

  await prisma.compraFerramenta.update({
    where: { id: compra.id },
    data: {
      mpPaymentId: opts.paymentId,
      status: novo,
    },
  });
  if (novo === "PAGO") {
    await notificarVendaFerramenta(compra.id);
    try {
      const agora = new Date();
      await gerarComissaoAfiliado({
        accountId: compra.accountId,
        tipoOrigem: "FERRAMENTA",
        origemId: compra.id,
        valorPago: Number(compra.valorPago),
        mesReferencia: agora.getMonth() + 1,
        anoReferencia: agora.getFullYear(),
      });
    } catch (err) {
      console.error("[comissao:ferramenta]", err);
    }
  }
  return true;
}

export async function processarPagamentoFerramenta(opts: {
  accountId: string;
  compraId: string;
  ferramentaNome: string;
  valor: number;
  conta: ContaMpPayer;
  metodo: "PIX" | "CARTAO";
  formData: Record<string, unknown>;
  deviceSessionId?: string | null;
}): Promise<ResultadoPagamentoFerramenta> {
  const compra = await prisma.compraFerramenta.findFirst({
    where: { id: opts.compraId, accountId: opts.accountId },
  });
  if (!compra) {
    throw new Error("Compra não encontrada.");
  }
  if (compra.status === "PAGO") {
    return { compraId: compra.id, status: "PAGO", paymentId: compra.mpPaymentId ?? undefined };
  }

  const title = `Poeira Tecnologia — ${opts.ferramentaNome}`;
  const description = `Ferramenta digital — ${opts.ferramentaNome}`;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://poeira.tech";
  const deviceOpts = mpDeviceRequestOptions(opts.deviceSessionId) ?? {};
  const idempotencyKey = `ferramenta:${opts.compraId}`;

  const brickIdentification =
    opts.formData.payer && typeof opts.formData.payer === "object"
      ? (
          opts.formData.payer as {
            identification?: { type?: string; number?: string };
          }
        ).identification
      : undefined;
  const payerBase = montarPayerPagamento(opts.conta);
  const cpfForm = soDigitos(brickIdentification?.number);
  const payer = {
    ...payerBase,
    ...(brickIdentification?.type && brickIdentification?.number
      ? { identification: brickIdentification }
      : cpfForm.length === 11
        ? { identification: { type: "CPF", number: cpfForm } }
        : {}),
  };

  const body: Record<string, unknown> = {
    ...opts.formData,
    transaction_amount: opts.valor,
    description: title,
    installments: (opts.formData.installments as number | undefined) ?? 1,
    payer,
    additional_info: montarAdditionalInfo(opts.conta, [
      {
        id: opts.compraId,
        title,
        description,
        unit_price: opts.valor,
      },
    ]),
    external_reference: montarExternalRefFerramenta(opts.compraId),
    notification_url: `${baseUrl}/api/webhooks/mercadopago`,
  };

  if (opts.metodo === "PIX") {
    body.payment_method_id = "pix";
  }

  const result = await payment.create({
    body: body as never,
    requestOptions: {
      ...deviceOpts,
      idempotencyKey,
    },
  });

  const paymentId = result.id != null ? String(result.id) : undefined;
  const novo = statusCompraFerramentaDeMp({
    status: result.status,
    statusDetail: result.status_detail,
  });

  await prisma.compraFerramenta.update({
    where: { id: opts.compraId },
    data: {
      mpPaymentId: paymentId ?? compra.mpPaymentId,
      status: novo === "PENDENTE" ? "PENDENTE" : novo,
      metodoPagamento: opts.metodo,
    },
  });

  if (novo === "PAGO") {
    await notificarVendaFerramenta(compra.id);
    try {
      const agora = new Date();
      await gerarComissaoAfiliado({
        accountId: compra.accountId,
        tipoOrigem: "FERRAMENTA",
        origemId: compra.id,
        valorPago: Number(compra.valorPago),
        mesReferencia: agora.getMonth() + 1,
        anoReferencia: agora.getFullYear(),
      });
    } catch (err) {
      console.error("[comissao:ferramenta]", err);
    }
  }

  return {
    compraId: opts.compraId,
    status: novo === "REEMBOLSADO" ? "CANCELADO" : novo,
    paymentId,
    pix: extrairPixQrDoPayment(result),
  };
}
