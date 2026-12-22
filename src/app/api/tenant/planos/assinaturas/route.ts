import { resolvePlanosTenant } from "@/lib/planos-api-server";
import { criarMovimentoFinanceiroPlano } from "@/lib/financeiro-plano";
import { expirarAssinaturasVencidas, serializeAssinatura } from "@/lib/planos-server";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  getUnidadeIdForCreate,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const assinaturaInclude = {
  plano: {
    include: {
      servicos: { include: { servico: { select: { id: true, nome: true } } } },
    },
  },
  cliente: { select: { id: true, nome: true, telefone: true } },
} as const;

export async function GET(request: Request) {
  const auth = await resolvePlanosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const clienteScopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await expirarAssinaturasVencidas(tx, scopeWhere);
  });

  const assinaturas = await prisma.planoAssinatura.findMany({
    where: scopeWhere,
    include: assinaturaInclude,
    orderBy: [{ status: "asc" }, { criadoEm: "desc" }],
  });

  return NextResponse.json({
    assinaturas: assinaturas.map((a) => serializeAssinatura(a, now)),
  });
}

export async function POST(request: Request) {
  const auth = await resolvePlanosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const clienteScopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const planoId = typeof body.planoId === "string" ? body.planoId : "";
  const clienteId = typeof body.clienteId === "string" ? body.clienteId : "";

  if (!planoId || !clienteId) {
    return NextResponse.json({ error: "Plano e cliente são obrigatórios." }, { status: 400 });
  }

  const plano = await prisma.plano.findFirst({
    where: { id: planoId, ...scopeWhere, ativo: true },
  });

  if (!plano) {
    return NextResponse.json({ error: "Plano não encontrado." }, { status: 404 });
  }

  const cliente = await prisma.cliente.findFirst({
    where: { id: clienteId, ...clienteScopeWhere },
  });

  if (!cliente) {
    return NextResponse.json({ error: "Cliente não encontrado." }, { status: 404 });
  }

  const inicioEm = new Date();
  const fimEm = new Date(inicioEm.getTime() + plano.duracaoDias * 86_400_000);

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);

    const assinatura = await prisma.$transaction(async (tx) => {
      const created = await tx.planoAssinatura.create({
        data: {
          accountId: account.id,
          unidadeId,
          planoId,
          clienteId,
          status: "ATIVA",
          origem: "BARBEIRO",
          inicioEm,
          fimEm,
          observacao:
            typeof body.observacao === "string" ? body.observacao.trim() || null : null,
        },
        include: assinaturaInclude,
      });

      await criarMovimentoFinanceiroPlano(tx, {
        accountId: account.id,
        unidadeId,
        assinaturaId: created.id,
        planoNome: plano.nome,
        clienteNome: cliente.nome,
        valor: plano.preco,
        origem: "BARBEIRO",
        formaPagamento:
          typeof body.formaPagamento === "string" ? body.formaPagamento.slice(0, 30) || null : null,
      });

      return created;
    });

    return NextResponse.json({
      assinatura: serializeAssinatura(assinatura),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao vincular cliente.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
