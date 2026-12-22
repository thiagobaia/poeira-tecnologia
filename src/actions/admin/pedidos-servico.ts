"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { gerarTokenLink, linkAtualizado, urlDoLink } from "@/lib/checkout-link";
import { prisma } from "@/lib/prisma";

/**
 * Pedidos de serviço no admin: orçamento → checkout Poeira Tecnologia → pagamento.
 * O checkout é um LinkCheckout tipo SERVICO (mesma página e webhook dos
 * links dos agentes); o pago volta para o pedido em checkout-link.aoPagar.
 */

export type ResultadoPedido = { ok: boolean; mensagem: string; url?: string };

function revalidar(id: string) {
  revalidatePath("/admin/servicos/leads");
  revalidatePath(`/admin/servicos/leads/${id}`);
}

const orcamentoSchema = z.object({
  titulo: z.string().trim().min(3, "Dê um nome ao projeto.").max(120, "Nome muito longo."),
  valor: z.coerce.number({ error: "Valor inválido." }).min(1, "Informe o valor.").max(100_000, "Valor alto demais para o checkout."),
  escopo: z.string().trim().min(10, "Descreva o que está incluído.").max(4000, "Escopo muito longo."),
  prazo: z.string().trim().min(2, "Informe o prazo de entrega.").max(80),
});

function valorDoCampo(v: FormDataEntryValue | null): string {
  // Aceita "1.500,00", "1500,5" e "1500.50".
  const s = String(v ?? "").trim().replace(/[^\d,.-]/g, "");
  if (s.includes(",")) return s.replace(/\./g, "").replace(",", ".");
  return s;
}

export async function salvarOrcamentoPedido(id: string, form: FormData): Promise<ResultadoPedido> {
  await requireSuperAdminAction();
  const p = await prisma.leadServico.findUnique({ where: { id }, include: { linkCheckout: true } });
  if (!p) return { ok: false, mensagem: "Pedido não encontrado." };
  if (p.linkCheckout?.status === "PAGO") return { ok: false, mensagem: "Este pedido já foi pago: o orçamento não muda mais." };
  const d = orcamentoSchema.safeParse({
    titulo: form.get("titulo"),
    valor: valorDoCampo(form.get("valor")),
    escopo: form.get("escopo"),
    prazo: form.get("prazo"),
  });
  if (!d.success) return { ok: false, mensagem: d.error.issues[0]?.message ?? "Confira o orçamento." };

  // Orçamento mudou com link aberto: o link antigo é cancelado (o valor não bate mais).
  const mudouValor = p.orcamentoValor == null || Number(p.orcamentoValor) !== d.data.valor || p.orcamentoTitulo !== d.data.titulo;
  if (mudouValor && p.linkCheckout && (p.linkCheckout.status === "ABERTO" || p.linkCheckout.status === "RECUSADO")) {
    await prisma.linkCheckout.update({ where: { id: p.linkCheckout.id }, data: { status: "CANCELADO" } });
  }
  await prisma.leadServico.update({
    where: { id },
    data: {
      orcamentoTitulo: d.data.titulo,
      orcamentoValor: d.data.valor,
      orcamentoEscopo: d.data.escopo,
      orcamentoPrazo: d.data.prazo,
      status: "ORCAMENTO",
    },
  });
  revalidar(id);
  return { ok: true, mensagem: mudouValor && p.linkCheckout ? "Orçamento salvo. O link antigo foi cancelado: gere um novo." : "Orçamento salvo." };
}

export async function gerarCheckoutPedido(id: string, validadeDias = 7): Promise<ResultadoPedido> {
  await requireSuperAdminAction();
  const p = await prisma.leadServico.findUnique({ where: { id }, include: { linkCheckout: true } });
  if (!p) return { ok: false, mensagem: "Pedido não encontrado." };
  if (p.orcamentoValor == null || !p.orcamentoTitulo) return { ok: false, mensagem: "Salve o orçamento antes de gerar o checkout." };
  if (p.linkCheckout?.status === "PAGO") return { ok: false, mensagem: "Este pedido já foi pago." };
  if (p.linkCheckout?.status === "PENDENTE") return { ok: false, mensagem: "Há um pagamento em análise neste link. Espere o resultado." };

  const dias = Math.min(30, Math.max(1, Math.round(validadeDias)));
  const descricao = [p.orcamentoEscopo, p.orcamentoPrazo ? `Entrega: ${p.orcamentoPrazo}.` : null].filter(Boolean).join("\n\n").slice(0, 500);
  const link = await prisma.$transaction(async (tx) => {
    if (p.linkCheckout && p.linkCheckout.status !== "CANCELADO" && p.linkCheckout.status !== "EXPIRADO") {
      await tx.linkCheckout.update({ where: { id: p.linkCheckout.id }, data: { status: "CANCELADO" } });
    }
    const novo = await tx.linkCheckout.create({
      data: {
        token: gerarTokenLink(),
        email: p.email.toLowerCase(),
        tipo: "SERVICO",
        produtoId: p.servicoId,
        produtoNome: p.orcamentoTitulo!,
        descricao,
        valor: p.orcamentoValor!,
        agenteNome: "Equipe Poeira Tecnologia",
        expiraEm: new Date(Date.now() + dias * 86_400_000),
      },
    });
    await tx.leadServico.update({ where: { id }, data: { linkCheckoutId: novo.id, status: "CHECKOUT" } });
    return novo;
  });
  revalidar(id);
  return { ok: true, mensagem: "Checkout gerado. Mande o link para o cliente.", url: urlDoLink(link.token) };
}

/** Pergunta ao Mercado Pago (Pix ou cartão em análise) e vence o link fora do prazo. */
export async function atualizarPagamentoPedido(id: string): Promise<ResultadoPedido> {
  await requireSuperAdminAction();
  const p = await prisma.leadServico.findUnique({ where: { id }, include: { linkCheckout: true } });
  if (!p?.linkCheckout) return { ok: false, mensagem: "Sem checkout gerado." };
  const l = await linkAtualizado(p.linkCheckout);
  if (l.status === "PAGO" && p.status !== "PAGO") await prisma.leadServico.update({ where: { id }, data: { status: "PAGO" } });
  revalidar(id);
  return { ok: true, mensagem: l.status === "PAGO" ? "Pago." : "Status atualizado." };
}

export async function marcarPedidoPerdido(id: string, perdido: boolean): Promise<ResultadoPedido> {
  await requireSuperAdminAction();
  const p = await prisma.leadServico.findUnique({ where: { id }, include: { linkCheckout: true } });
  if (!p) return { ok: false, mensagem: "Pedido não encontrado." };
  if (p.linkCheckout?.status === "PAGO") return { ok: false, mensagem: "Pedido pago não vira perdido." };
  if (perdido && p.linkCheckout && (p.linkCheckout.status === "ABERTO" || p.linkCheckout.status === "RECUSADO")) {
    await prisma.linkCheckout.update({ where: { id: p.linkCheckout.id }, data: { status: "CANCELADO" } });
  }
  await prisma.leadServico.update({
    where: { id },
    data: { status: perdido ? "PERDIDO" : p.orcamentoValor != null ? "ORCAMENTO" : "NOVO" },
  });
  revalidar(id);
  return { ok: true, mensagem: perdido ? "Pedido encerrado." : "Pedido reaberto." };
}

/** Apaga um serviço do catálogo (os pedidos dele ficam, como pedido geral). */
export async function excluirServicoPlataforma(id: string): Promise<ResultadoPedido> {
  await requireSuperAdminAction();
  const s = await prisma.servicoPlataforma.findUnique({ where: { id }, include: { _count: { select: { contratos: true } } } });
  if (!s) return { ok: false, mensagem: "Serviço não encontrado." };
  if (s._count.contratos > 0) return { ok: false, mensagem: "Tem contrato ligado a este serviço: desative em vez de apagar." };
  await prisma.$transaction([
    prisma.leadServico.updateMany({ where: { servicoId: id }, data: { servicoId: null } }),
    prisma.servicoPlataforma.delete({ where: { id } }),
  ]);
  revalidatePath("/admin/servicos");
  revalidatePath("/servicos");
  return { ok: true, mensagem: "Serviço apagado." };
}
