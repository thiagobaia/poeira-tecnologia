import { toDateKeyBR } from "@/lib/agenda-date";
import { resolvePlanosTenant } from "@/lib/planos-api-server";
import { criarMovimentoFinanceiroPlano } from "@/lib/financeiro-plano";
import { serializeAssinatura } from "@/lib/planos-server";
import { prisma } from "@/lib/prisma";
import { getUnidadeIdForCreate, buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { PEDIDO_WHATSAPP } from "@/lib/conversas/acoes";
import { after, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const assinaturaInclude = {
  plano: {
    include: {
      servicos: { include: { servico: { select: { id: true, nome: true } } } },
    },
  },
  cliente: { select: { id: true, nome: true, telefone: true } },
} as const;

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await resolvePlanosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { id } = await context.params;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const acao = typeof body.acao === "string" ? body.acao : "";
  if (!["aprovar", "cancelar", "renovar"].includes(acao)) {
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  }

  const assinatura = await prisma.planoAssinatura.findFirst({
    where: { id, ...scopeWhere },
    include: { plano: true, cliente: { select: { id: true, nome: true, telefone: true } } },
  });

  if (!assinatura) {
    return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
  }

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);
    let data: Record<string, unknown> = {};

    if (acao === "aprovar") {
      if (assinatura.status !== "PENDENTE") {
        return NextResponse.json({ error: "Apenas assinaturas pendentes podem ser aprovadas." }, { status: 400 });
      }
      const inicioEm = new Date();
      const fimEm = new Date(
        inicioEm.getTime() + assinatura.plano.duracaoDias * 86_400_000,
      );
      data = { status: "ATIVA", inicioEm, fimEm };
    } else if (acao === "cancelar") {
      data = { status: "CANCELADA" };
    } else if (acao === "renovar") {
      const inicioEm = new Date();
      const fimEm = new Date(
        inicioEm.getTime() + assinatura.plano.duracaoDias * 86_400_000,
      );
      data = {
        status: "ATIVA",
        inicioEm,
        fimEm,
        usosConsumidos: 0,
        avisoLimiteEnviado: false,
      };
    }

    const atualizada = await prisma.$transaction(async (tx) => {
      const updated = await tx.planoAssinatura.update({
        where: { id },
        data,
        include: assinaturaInclude,
      });

      if (acao === "aprovar") {
        await criarMovimentoFinanceiroPlano(tx, {
          accountId: account.id,
          unidadeId,
          assinaturaId: id,
          planoNome: assinatura.plano.nome,
          clienteNome: assinatura.cliente.nome,
          valor: assinatura.plano.preco,
          origem: assinatura.origem,
          verificarDuplicata: true,
        });
      } else if (acao === "renovar") {
        await criarMovimentoFinanceiroPlano(tx, {
          accountId: account.id,
          unidadeId,
          assinaturaId: id,
          planoNome: assinatura.plano.nome,
          clienteNome: assinatura.cliente.nome,
          valor: assinatura.plano.preco,
          origem: assinatura.origem,
          renovacao: true,
        });
      }

      return updated;
    });

    // Pediu pelo WhatsApp: recebe a confirmação por lá.
    if (acao === "aprovar" && assinatura.observacao === PEDIDO_WHATSAPP && assinatura.unidadeId) {
      const dados = { unidadeId: assinatura.unidadeId, accountId: account.id, cliente: assinatura.cliente, autorNome: "Clube" };
      const ate = atualizada.fimEm?.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
      after(async () => {
        const { mandarAutomatica } = await import("@/lib/conversas/automaticas");
        await mandarAutomatica({ ...dados, texto: `Pagamento confirmado! Seu plano ${assinatura.plano.nome} já está ativo${ate ? ` até ${ate}` : ""}. Quando quiser marcar um horário, é só chamar aqui.` }).catch((e) => console.error("[clube] aviso", e));
      });
    }

    return NextResponse.json({
      assinatura: serializeAssinatura(atualizada),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar assinatura.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * Desvincula um plano vinculado por engano: apaga a assinatura e a receita
 * lançada junto. Só para vínculos manuais feitos hoje e ainda sem uso — o
 * resto segue pelo fluxo de cancelamento (PATCH acao=cancelar).
 */
export async function DELETE(request: Request, context: RouteContext) {
  const auth = await resolvePlanosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { id } = await context.params;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const assinatura = await prisma.planoAssinatura.findFirst({
    where: { id, ...scopeWhere },
    include: { _count: { select: { usos: true, agendamentoItens: true } } },
  });

  if (!assinatura) {
    return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
  }
  if (
    assinatura.origem !== "BARBEIRO" ||
    toDateKeyBR(assinatura.criadoEm) !== toDateKeyBR(new Date())
  ) {
    return NextResponse.json(
      { error: "Só é possível desvincular planos vinculados hoje." },
      { status: 400 },
    );
  }
  if (assinatura._count.usos > 0 || assinatura._count.agendamentoItens > 0) {
    return NextResponse.json(
      { error: "Este plano já foi usado em atendimentos. Cancele pelo Catálogo." },
      { status: 400 },
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.movimentoFinanceiro.deleteMany({
        where: {
          accountId: account.id,
          tipo: "RECEITA",
          origem: "PLANO",
          observacao: { contains: `assinatura:${id}` },
        },
      });
      await tx.planoAssinatura.delete({ where: { id } });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao desvincular plano.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
