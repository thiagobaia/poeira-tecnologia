import { resolvePlanosTenant } from "@/lib/planos-api-server";
import { serializePlano } from "@/lib/planos-server";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  getUnidadeIdForCreate,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await resolvePlanosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const servicoScopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);
  const { searchParams } = new URL(request.url);
  const incluirInativos = searchParams.get("incluirInativos") === "true";

  const [planos, assinaturasAtivasPorPlano, servicos] = await Promise.all([
    prisma.plano.findMany({
      where: {
        ...scopeWhere,
        ...(incluirInativos ? {} : { ativo: true }),
      },
      include: {
        servicos: {
          include: { servico: { select: { id: true, nome: true } } },
        },
        _count: {
          select: {
            assinaturas: { where: { status: "ATIVA" } },
          },
        },
      },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    }),
    prisma.planoAssinatura.groupBy({
      by: ["planoId"],
      where: { ...scopeWhere, status: "ATIVA" },
      _count: { _all: true },
    }),
    prisma.servico.findMany({
      where: { ...servicoScopeWhere, ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, preco: true, duracaoMinutos: true },
    }),
  ]);

  const ativasMap = new Map(
    assinaturasAtivasPorPlano.map((g) => [g.planoId, g._count._all]),
  );

  const planosSerializados = planos.map((p) =>
    serializePlano(p, ativasMap.get(p.id) ?? p._count.assinaturas),
  );

  const totalAssinantes = planosSerializados.reduce((s, p) => s + p.totalAssinantes, 0);
  const receitaMensalTotal = planosSerializados.reduce((s, p) => s + p.receitaMensal, 0);

  return NextResponse.json({
    planos: planosSerializados,
    servicos: servicos.map((s) => ({
      id: s.id,
      nome: s.nome,
      preco: Number(s.preco),
      duracaoMinutos: s.duracaoMinutos,
    })),
    resumo: {
      totalPlanosAtivos: planosSerializados.filter((p) => p.ativo).length,
      totalAssinantes,
      receitaMensalTotal,
    },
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
  const servicoScopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const nome = typeof body.nome === "string" ? body.nome.trim() : "";
  if (!nome) {
    return NextResponse.json({ error: "Nome é obrigatório." }, { status: 400 });
  }

  const preco = Number(body.preco);
  if (!Number.isFinite(preco) || preco < 0) {
    return NextResponse.json({ error: "Preço inválido." }, { status: 400 });
  }

  const duracaoDias = Number(body.duracaoDias);
  if (!Number.isInteger(duracaoDias) || duracaoDias < 1) {
    return NextResponse.json({ error: "Duração inválida." }, { status: 400 });
  }

  const ilimitado = body.ilimitado !== false;
  const limiteUsos = ilimitado
    ? null
    : body.limiteUsos != null
      ? Number(body.limiteUsos)
      : null;

  if (!ilimitado && (!Number.isInteger(limiteUsos) || (limiteUsos ?? 0) < 1)) {
    return NextResponse.json({ error: "Limite de usos inválido." }, { status: 400 });
  }

  const servicoIds = Array.isArray(body.servicoIds)
    ? body.servicoIds.filter((id): id is string => typeof id === "string")
    : [];

  if (servicoIds.length === 0) {
    return NextResponse.json({ error: "Selecione ao menos um serviço." }, { status: 400 });
  }

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);

    const plano = await prisma.$transaction(async (tx) => {
      const servicosValidos = await tx.servico.findMany({
        where: { ...servicoScopeWhere, id: { in: servicoIds }, ativo: true },
        select: { id: true },
      });

      if (servicosValidos.length !== servicoIds.length) {
        throw new Error("Um ou mais serviços são inválidos.");
      }

      return tx.plano.create({
        data: {
          accountId: account.id,
          unidadeId,
          nome,
          descricao:
            typeof body.descricao === "string" ? body.descricao.trim() || null : null,
          preco,
          duracaoDias,
          limiteUsos,
          ativo: true,
          servicos: {
            create: servicoIds.map((servicoId) => ({ servicoId })),
          },
        },
        include: {
          servicos: {
            include: { servico: { select: { id: true, nome: true } } },
          },
          _count: { select: { assinaturas: { where: { status: "ATIVA" } } } },
        },
      });
    });

    return NextResponse.json({
      plano: serializePlano(plano, 0),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao criar plano.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
