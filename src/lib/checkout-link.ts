import "server-only";

import { randomBytes } from "crypto";

import type { LinkCheckout } from "@/generated/prisma/client";
import { notificarAdmin } from "@/lib/admin-notificacoes";
import { formatarMoeda } from "@/lib/format";
import { payment } from "@/lib/mercadopago";
import { mpDeviceRequestOptions } from "@/lib/mp-payer";
import { extrairPixQrDoPayment, type PixQrData } from "@/lib/mp-pix";
import { prisma } from "@/lib/prisma";

/**
 * Link de checkout gerado por um agente: poeira.tech/checkout/link/{token}.
 * A página é da Poeira Tecnologia e cobra com os Bricks do Mercado Pago (cartão) ou Pix,
 * sem login e sem mandar o cliente para o site do Mercado Pago.
 */

export const STATUS_LINK = ["ABERTO", "PENDENTE", "PAGO", "RECUSADO", "CANCELADO", "EXPIRADO"] as const;
export type StatusLink = (typeof STATUS_LINK)[number];

const PREFIXO_REF = "linkcheckout|";

export function montarExternalRefLink(id: string) {
  return `${PREFIXO_REF}${id}`;
}

export function parseExternalRefLink(ref: string | null | undefined): string | null {
  if (!ref?.startsWith(PREFIXO_REF)) return null;
  return ref.slice(PREFIXO_REF.length).trim() || null;
}

export function gerarTokenLink() {
  return randomBytes(18).toString("base64url");
}

export function urlDoLink(token: string) {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://poeira.tech").replace(/\/+$/, "");
  return `${base}/checkout/link/${token}`;
}

function statusDeMp(status?: string | null): StatusLink {
  const s = (status ?? "").toLowerCase();
  if (s === "approved") return "PAGO";
  if (s === "rejected") return "RECUSADO";
  if (s === "cancelled" || s === "canceled" || s === "refunded" || s === "charged_back") return "CANCELADO";
  return "PENDENTE";
}

/** Vencido e não pago vira EXPIRADO (na leitura, sem cron). */
export async function linkAtualizado(link: LinkCheckout): Promise<LinkCheckout> {
  if ((link.status === "ABERTO" || link.status === "RECUSADO") && link.expiraEm.getTime() < Date.now()) {
    return prisma.linkCheckout.update({ where: { id: link.id }, data: { status: "EXPIRADO" } });
  }
  // Pix ou cartão em análise: pergunta ao Mercado Pago (o webhook também atualiza).
  if (link.status === "PENDENTE" && link.mpPaymentId) {
    try {
      const mp = await payment.get({ id: link.mpPaymentId });
      await aplicarStatusLinkPorPayment({ paymentId: String(mp.id ?? link.mpPaymentId), status: mp.status, externalReference: mp.external_reference ?? null });
      return (await prisma.linkCheckout.findUnique({ where: { id: link.id } })) ?? link;
    } catch {
      return link;
    }
  }
  return link;
}

/** Webhook e consulta: aplica o status do pagamento no link. Devolve false se o pagamento não é de um link. */
export async function aplicarStatusLinkPorPayment(opts: {
  paymentId: string;
  status?: string | null;
  externalReference?: string | null;
  /** Valor cobrado de fato (transaction_amount) e parcelas. */
  valor?: number | null;
  parcelas?: number | null;
}): Promise<boolean> {
  const id = parseExternalRefLink(opts.externalReference);
  const link = id
    ? await prisma.linkCheckout.findUnique({ where: { id } })
    : await prisma.linkCheckout.findFirst({ where: { mpPaymentId: opts.paymentId } });
  if (!link) return false;
  if (link.status === "PAGO" && statusDeMp(opts.status) !== "CANCELADO") return true;

  const novo = statusDeMp(opts.status);
  const r = await prisma.linkCheckout.updateMany({
    where: { id: link.id, status: { not: novo } },
    data: {
      status: novo,
      mpPaymentId: opts.paymentId,
      ...(novo === "PAGO"
        ? {
            pagoEm: new Date(),
            ...(opts.valor ? { valorPago: opts.valor } : {}),
            ...(opts.parcelas ? { parcelasPagas: opts.parcelas } : {}),
          }
        : {}),
    },
  });
  if (r.count && novo === "PAGO") await aoPagar(link.id);
  return true;
}

/** Pago: avisa o admin, grava no feed (e no lead, se veio de um) e entrega o que dá para entregar sozinho. */
async function aoPagar(id: string) {
  const link = await prisma.linkCheckout.findUnique({ where: { id } });
  if (!link) return;
  const valor = formatarMoeda(Number(link.valorPago ?? link.valor));
  const etapaTxt = link.etapas > 1 ? ` (etapa ${link.etapa} de ${link.etapas})` : "";
  const texto = `Pagamento confirmado: ${link.produtoNome}${etapaTxt} · ${valor} · ${link.email}`;

  if (link.cupomCodigo) {
    await prisma.cupomCheckout.updateMany({ where: { codigo: link.cupomCodigo }, data: { totalUsos: { increment: 1 } } }).catch(() => null);
  }
  // Venda em etapas: a entrega automática só sai quando a última etapa cai.
  const grupoQuitado = link.grupoId
    ? (await prisma.linkCheckout.count({ where: { grupoId: link.grupoId, status: { not: "PAGO" } } })) === 0
    : true;

  // Pedido de serviço da Central/site: o pedido passa a pago.
  const pedido = await prisma.leadServico
    .updateMany({ where: { linkCheckoutId: link.id }, data: { status: "PAGO" } })
    .catch(() => ({ count: 0 }));
  const pedidoId = pedido.count ? (await prisma.leadServico.findFirst({ where: { linkCheckoutId: link.id }, select: { id: true } }))?.id : null;

  const entregue = !grupoQuitado
    ? null
    : await entregar(link).catch((e) => {
    console.error("[checkout-link] entrega", e);
    return null;
  });

  // Link ligado a uma prévia: avisa para converter em conta (nunca converte sozinho).
  // Em etapas, a entrada já fecha o negócio.
  const previa = link.previaId && link.etapa === 1
    ? await prisma.sitePrevia.findUnique({ where: { id: link.previaId }, select: { id: true, dados: true, slug: true } })
    : null;
  if (previa) {
    const nome = (previa.dados as { nomeExibicao?: string } | null)?.nomeExibicao ?? previa.slug;
    await notificarAdmin({
      tipo: "PREVIA_PAGA",
      titulo: `Prévia ${nome} paga — converter`,
      descricao: `${valor} · ${link.email}. Abra a prévia e use "Converter em conta".`,
      url: `/admin/prospeccao/previas/${previa.id}?converter=${encodeURIComponent(link.email)}`,
      chave: `previa-paga:${link.id}`,
    });
  }

  await Promise.allSettled([
    notificarAdmin({
      tipo: link.tipo === "FERRAMENTA" ? "COMPRA_FERRAMENTA" : "CONTRATO_SERVICO",
      titulo: texto,
      descricao: pedidoId
        ? "Pedido de serviço pago. Combine o início com o cliente."
        : !grupoQuitado
          ? `Entrada recebida. Faltam ${link.etapas - link.etapa} pagamento(s) desta venda.`
          : (entregue ?? "Ative o que foi comprado para este e-mail."),
      url: "/admin/financeiro/transacoes",
      chave: `link-checkout:${link.id}`,
    }),
    prisma.eventoAgente.create({
      data: {
        chaveAgenteId: link.chaveAgenteId,
        agenteNome: link.agenteNome ?? "Agente",
        area: "checkout",
        acao: "pagamento_confirmado",
        texto: entregue ? `${texto}. ${entregue}` : texto,
        link: "/admin/financeiro/transacoes",
      },
    }),
    link.leadId
      ? prisma.prospeccaoEvento.create({
          data: { leadId: link.leadId, agente: "EXTERNO", tipo: "NOTA", texto, agenteNome: link.agenteNome, chaveAgenteId: link.chaveAgenteId },
        })
      : Promise.resolve(),
  ]);
}

/**
 * Entrega automática quando o e-mail já tem conta: ferramenta vira compra paga,
 * pacote entra na conta. Plano, serviço e site ficam para a equipe ativar
 * (o aviso no sino diz isso).
 */
async function entregar(link: LinkCheckout): Promise<string | null> {
  const conta = await prisma.account.findFirst({ where: { email: { equals: link.email, mode: "insensitive" } }, select: { id: true } });
  if (!conta || !link.produtoId) return null;
  if (link.tipo === "FERRAMENTA") {
    const ja = await prisma.compraFerramenta.findFirst({ where: { accountId: conta.id, ferramentaId: link.produtoId, status: "PAGO" } });
    if (!ja) {
      await prisma.compraFerramenta.create({
        data: { accountId: conta.id, ferramentaId: link.produtoId, valorPago: link.valor, metodoPagamento: link.metodo ?? "PIX", status: "PAGO", mpPaymentId: link.mpPaymentId },
      });
    }
    return "Ferramenta liberada na conta.";
  }
  if (link.tipo === "PACOTE") {
    await prisma.accountPacote.upsert({
      where: { accountId_pacoteId: { accountId: conta.id, pacoteId: link.produtoId } },
      update: { ativo: true, cancelamentoAgendadoEm: null },
      create: { accountId: conta.id, pacoteId: link.produtoId, origem: "COMPRADO" },
    });
    return "Pacote liberado na conta.";
  }
  return null;
}

export type ResultadoPagamentoLink = { status: StatusLink; pix?: PixQrData | null; mensagem?: string };

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Parcela mínima aceita pelo Mercado Pago no cartão. */
export const PARCELA_MINIMA = 5;

/** Valor do Pix: o do link menos o desconto de Pix (se houver). */
export function valorPixDoLink(l: Pick<LinkCheckout, "valor" | "descontoPix">) {
  const v = Number(l.valor);
  const d = Number(l.descontoPix ?? 0);
  return d > 0 ? Math.max(1, r2(v * (1 - d / 100))) : v;
}

/** Quantas parcelas cabem no valor (parcela mínima de R$ 5). */
export function parcelasPossiveis(valor: number, max: number) {
  return Math.max(1, Math.min(max, 12, Math.floor(valor / PARCELA_MINIMA)));
}

export type OpcaoParcela = { n: number; valorParcela: number; total: number; semJuros: boolean };

type CustoMp = { installments: number; installment_rate: number; installment_amount: number; total_amount: number };
const cacheTaxas = new Map<string, { em: number; custos: CustoMp[] | null }>();

/** Taxas reais do cartão na conta do Mercado Pago (o que o cliente vai ver no Brick). Cache de 1 h. */
async function custosMp(valor: number): Promise<CustoMp[] | null> {
  const chave = valor.toFixed(2);
  const c = cacheTaxas.get(chave);
  if (c && Date.now() - c.em < 3_600_000) return c.custos;
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  if (!token) return null;
  let custos: CustoMp[] | null = null;
  try {
    const r = await fetch(`https://api.mercadopago.com/v1/payment_methods/installments?amount=${chave}&payment_method_id=master`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(4000),
    });
    if (r.ok) {
      const j = (await r.json()) as { payer_costs?: CustoMp[] }[];
      custos = j?.[0]?.payer_costs ?? null;
    }
  } catch {
    custos = null;
  }
  if (cacheTaxas.size > 500) cacheTaxas.clear();
  cacheTaxas.set(chave, { em: Date.now(), custos });
  return custos;
}

/**
 * Parcelas do link. "Sem juros" só quando o link promete E o Mercado Pago
 * confirma taxa zero para o cliente (nada de prometer o que o Brick desmente).
 */
export async function parcelasDoLink(l: Pick<LinkCheckout, "valor" | "parcelasMax" | "parcelasSemJuros">): Promise<{ opcoes: OpcaoParcela[]; jurosConferidos: boolean }> {
  const valor = Number(l.valor);
  const max = parcelasPossiveis(valor, l.parcelasMax);
  const custos = await custosMp(valor);
  const opcoes: OpcaoParcela[] = [];
  for (let n = 1; n <= max; n++) {
    const c = custos?.find((x) => x.installments === n);
    const taxaZero = n === 1 || (c ? c.installment_rate === 0 : false);
    const semJuros = n === 1 || (n <= l.parcelasSemJuros && taxaZero);
    if (c) opcoes.push({ n, valorParcela: r2(c.installment_amount), total: r2(c.total_amount), semJuros });
    else if (semJuros || !custos) opcoes.push({ n, valorParcela: r2(valor / n), total: valor, semJuros: n === 1 || (!custos && n <= l.parcelasSemJuros) });
  }
  return { opcoes, jurosConferidos: custos !== null };
}

/** O que a página mostra do link (resumo, Pix, parcelas, etapas). */
export async function ofertaDoLink(l: LinkCheckout) {
  const [{ opcoes }, grupo] = await Promise.all([
    parcelasDoLink(l),
    l.grupoId ? prisma.linkCheckout.findMany({ where: { grupoId: l.grupoId }, orderBy: { etapa: "asc" } }) : Promise.resolve([]),
  ]);
  const valor = Number(l.valor);
  const descontoCupom = Number(l.descontoCupom ?? 0);
  const semJuros = opcoes.filter((o) => o.semJuros && o.n > 1);
  return {
    valor,
    valorCheio: l.valorCheio ? Number(l.valorCheio) : descontoCupom > 0 ? r2(valor + descontoCupom) : null,
    cupom: l.cupomCodigo ? { codigo: l.cupomCodigo, desconto: descontoCupom } : null,
    permitirCupom: l.permitirCupom && l.etapas === 1,
    descontoPix: Number(l.descontoPix ?? 0),
    valorPix: valorPixDoLink(l),
    parcelas: opcoes,
    maiorSemJuros: semJuros.at(-1) ?? null,
    maiorParcelamento: opcoes.at(-1) ?? null,
    etapa: l.etapa,
    etapas: l.etapas,
    venceEm: l.venceEm?.toISOString() ?? null,
    grupo: grupo.map((g) => ({
      etapa: g.etapa,
      valor: Number(g.valor),
      status: g.status as StatusLink,
      venceEm: (g.venceEm ?? g.criadoEm).toISOString(),
      token: g.token,
      atual: g.id === l.id,
    })),
    total: grupo.length ? r2(grupo.reduce((s, g) => s + Number(g.valor), 0)) : valor,
    bloqueado: grupo.some((g) => g.etapa < l.etapa && g.status !== "PAGO"),
  };
}
export type OfertaLink = Awaited<ReturnType<typeof ofertaDoLink>>;

// ── Cupom ────────────────────────────────────────────────────────────────

export function normalizarCupom(codigo: string) {
  return codigo.trim().toUpperCase().replace(/\s+/g, "");
}

/** Erro que dá para mostrar ao cliente como está. */
export class ErroLink extends Error {}
export class ErroCupom extends ErroLink {}

/** Valida o cupom para o link e diz quanto ele tira de `base`. */
export async function descontoDoCupom(codigo: string, link: Pick<LinkCheckout, "email" | "tipo">, base: number) {
  const c = await prisma.cupomCheckout.findUnique({ where: { codigo: normalizarCupom(codigo) } });
  if (!c || !c.ativo) throw new ErroCupom("Cupom inválido.");
  if (c.validoAte && c.validoAte.getTime() < Date.now()) throw new ErroCupom("Este cupom venceu.");
  if (c.limiteUsos != null && c.totalUsos >= c.limiteUsos) throw new ErroCupom("Este cupom já foi usado o máximo de vezes.");
  if (c.email && c.email.toLowerCase() !== link.email.toLowerCase()) throw new ErroCupom("Este cupom não vale para este e-mail.");
  if (c.tipos.length && !c.tipos.includes(link.tipo)) throw new ErroCupom("Este cupom não vale para este produto.");
  if (c.valorMinimo && base < Number(c.valorMinimo)) throw new ErroCupom(`Este cupom vale a partir de ${formatarMoeda(Number(c.valorMinimo))}.`);
  const bruto = c.tipo === "PERCENTUAL" ? base * (Number(c.valor) / 100) : Number(c.valor);
  // Nunca zera: sobra pelo menos R$ 1 para o Mercado Pago cobrar.
  const desconto = r2(Math.min(bruto, base - 1));
  if (desconto <= 0) throw new ErroCupom("Este cupom não dá desconto neste valor.");
  return { codigo: c.codigo, desconto };
}

/** Aplica (ou tira, com codigo null) o cupom do link. */
export async function trocarCupomDoLink(link: LinkCheckout, codigo: string | null) {
  if (link.etapas > 1 || !link.permitirCupom) throw new ErroCupom("Este link não aceita cupom.");
  if (link.status !== "ABERTO" && link.status !== "RECUSADO") throw new ErroCupom("Há um pagamento em andamento neste link.");
  const base = r2(Number(link.valor) + Number(link.descontoCupom ?? 0));
  if (!codigo) {
    return prisma.linkCheckout.update({ where: { id: link.id }, data: { valor: base, cupomCodigo: null, descontoCupom: null } });
  }
  const d = await descontoDoCupom(codigo, link, base);
  return prisma.linkCheckout.update({ where: { id: link.id }, data: { valor: r2(base - d.desconto), cupomCodigo: d.codigo, descontoCupom: d.desconto } });
}

/** Cobra o link: cartão (formData do Brick) ou Pix (CPF). */
export async function pagarLink(opts: {
  link: LinkCheckout;
  metodo: "PIX" | "CARTAO";
  cpf?: string;
  nome?: string;
  formData?: Record<string, unknown>;
  deviceSessionId?: string;
}): Promise<ResultadoPagamentoLink> {
  const { link } = opts;
  if (link.grupoId && link.etapa > 1) {
    const antes = await prisma.linkCheckout.count({ where: { grupoId: link.grupoId, etapa: { lt: link.etapa }, status: { not: "PAGO" } } });
    if (antes) throw new ErroLink("Pague a etapa anterior primeiro.");
  }
  const pix = opts.metodo === "PIX";
  const valor = pix ? valorPixDoLink(link) : Number(link.valor);
  const parcelas = pix ? 1 : Math.max(1, Math.trunc(Number(opts.formData?.installments ?? 1)) || 1);
  if (parcelas > parcelasPossiveis(valor, link.parcelasMax)) {
    throw new ErroLink(`Este link aceita até ${parcelasPossiveis(valor, link.parcelasMax)}x.`);
  }
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://poeira.tech").replace(/\/+$/, "");
  const cpf = (opts.cpf ?? "").replace(/\D/g, "");
  const nome = (opts.nome ?? "").trim().split(/\s+/);
  const titulo = `Poeira Tecnologia — ${link.produtoNome}${link.etapas > 1 ? ` (${link.etapa}/${link.etapas})` : ""}`;

  const body: Record<string, unknown> = {
    ...(opts.formData ?? {}),
    transaction_amount: valor,
    description: titulo,
    installments: parcelas,
    external_reference: montarExternalRefLink(link.id),
    notification_url: `${baseUrl}/api/webhooks/mercadopago`,
    additional_info: { items: [{ id: link.id, title: titulo, description: link.descricao ?? link.produtoNome, quantity: 1, unit_price: valor }] },
  };
  const payerBrick = (opts.formData?.payer ?? {}) as Record<string, unknown>;
  body.payer = {
    ...payerBrick,
    email: (payerBrick.email as string | undefined) || link.email,
    ...(nome[0] ? { first_name: nome[0] } : {}),
    ...(nome.length > 1 ? { last_name: nome.slice(1).join(" ") } : {}),
    ...(cpf.length === 11 ? { identification: { type: "CPF", number: cpf } } : {}),
  };
  if (pix) body.payment_method_id = "pix";

  // Uma tentativa por link, método e valor (o Pix gerado de novo volta o mesmo QR;
  // trocou o cupom, o valor muda e sai um Pix novo).
  // Janela de 30 min: o Pix vencido gera outro na janela seguinte.
  const tentativa = pix ? `pix:${Math.round(valor * 100)}:${Math.floor(Date.now() / 1_800_000)}` : `cartao:${randomBytes(6).toString("hex")}`;
  const r = await payment.create({
    body: body as never,
    requestOptions: { ...(mpDeviceRequestOptions(opts.deviceSessionId) ?? {}), idempotencyKey: `link:${link.id}:${tentativa}` },
  });
  const paymentId = r.id != null ? String(r.id) : null;
  const novo = statusDeMp(r.status);
  await prisma.linkCheckout.update({
    where: { id: link.id },
    data: { metodo: opts.metodo, mpPaymentId: paymentId ?? link.mpPaymentId, valorPago: valor, parcelasPagas: parcelas },
  });
  if (paymentId) {
    await aplicarStatusLinkPorPayment({ paymentId, status: r.status, externalReference: montarExternalRefLink(link.id), valor, parcelas });
  }

  return {
    status: novo,
    pix: pix ? extrairPixQrDoPayment(r) : null,
    ...(novo === "RECUSADO" ? { mensagem: "Pagamento recusado. Confira os dados ou use outro cartão." } : {}),
  };
}

/** O link como a API devolve. */
export function linkParaApi(l: LinkCheckout) {
  return {
    id: l.id,
    url: urlDoLink(l.token),
    email: l.email,
    tipo: l.tipo,
    produtoId: l.produtoId,
    produto: l.produtoNome,
    descricao: l.descricao,
    valor: Number(l.valor),
    valorCheio: l.valorCheio ? Number(l.valorCheio) : null,
    cupom: l.cupomCodigo ? { codigo: l.cupomCodigo, desconto: Number(l.descontoCupom ?? 0) } : null,
    permitirCupom: l.permitirCupom,
    parcelasMax: l.parcelasMax,
    parcelasSemJuros: l.parcelasSemJuros,
    descontoPix: l.descontoPix ? Number(l.descontoPix) : null,
    valorPix: valorPixDoLink(l),
    etapa: l.etapa,
    etapas: l.etapas,
    grupoId: l.grupoId,
    venceEm: l.venceEm?.toISOString() ?? null,
    status: l.status as StatusLink,
    pago: l.status === "PAGO",
    metodo: l.metodo,
    valorPago: l.valorPago ? Number(l.valorPago) : null,
    parcelasPagas: l.parcelasPagas,
    leadId: l.leadId,
    expiraEm: l.expiraEm.toISOString(),
    pagoEm: l.pagoEm?.toISOString() ?? null,
    criadoEm: l.criadoEm.toISOString(),
    agente: l.agenteNome,
  };
}
