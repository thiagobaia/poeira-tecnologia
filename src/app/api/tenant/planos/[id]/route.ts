import {
  MENSAGEM_EXCLUSAO_HISTORICO_EXTERNO,
  planoTemHistoricoExterno,
  STATUS_ASSINATURA_HISTORICO_EXTERNO,
} from "@/lib/exclusao-historico";
import { resolvePlanosTenant } from "@/lib/planos-api-server";
import { serializePlano } from "@/lib/planos-server";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const auth = await resolvePlanosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { id } = await context.params;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const servicoScopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const existente = await prisma.plano.findFirst({
    where: { id, ...scopeWhere },
  });

  if (!existente) {
    return NextResponse.json({ error: "Plano não encontrado." }, { status: 404 });
  }

  const ilimitado = body.ilimitado !== false && body.limiteUsos === undefined
    ? existente.limiteUsos == null
    : body.ilimitado !== false;

  const limiteUsos = ilimitado
    ? null
    : body.limiteUsos !== undefined
      ? Number(body.limiteUsos)
      : existente.limiteUsos;

  const servicoIds = Array.isArray(body.servicoIds)
    ? body.servicoIds.filter((sid): sid is string => typeof sid === "string")
    : null;

  try {
    const plano = await prisma.$transaction(async (tx) => {
      if (servicoIds) {
        if (servicoIds.length === 0) {
          throw new Error("Selecione ao menos um serviço.");
        }
        const servicosValidos = await tx.servico.findMany({
          where: { ...servicoScopeWhere, id: { in: servicoIds }, ativo: true },
          select: { id: true },
        });
        if (servicosValidos.length !== servicoIds.length) {
          throw new Error("Um ou mais serviços são inválidos.");
        }
        await tx.planoServico.deleteMany({ where: { planoId: id } });
        await tx.planoServico.createMany({
          data: servicoIds.map((servicoId) => ({ planoId: id, servicoId })),
        });
      }

      const updated = await tx.plano.update({
        where: { id },
        data: {
          nome: typeof body.nome === "string" ? body.nome.trim() : existente.nome,
          descricao:
            body.descricao !== undefined
              ? typeof body.descricao === "string"
                ? body.descricao.trim() || null
                : null
              : existente.descricao,
          preco: body.preco !== undefined ? Number(body.preco) : existente.preco,
          duracaoDias:
            body.duracaoDias !== undefined
              ? Number(body.duracaoDias)
              : existente.duracaoDias,
          limiteUsos,
          ativo: body.ativo !== undefined ? Boolean(body.ativo) : existente.ativo,
        },
        include: {
          servicos: {
            include: { servico: { select: { id: true, nome: true } } },
          },
          _count: { select: { assinaturas: { where: { status: "ATIVA" } } } },
        },
      });

      return updated;
    });

    const ativas = await prisma.planoAssinatura.count({
      where: { planoId: id, status: "ATIVA" },
    });

    return NextResponse.json({
      plano: serializePlano(plano, ativas),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao atualizar plano.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const auth = await resolvePlanosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { id } = await context.params;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const existente = await prisma.plano.findFirst({
    where: { id, ...scopeWhere },
    include: {
      _count: {
        select: {
          assinaturas: {
            where: {
              OR: [
                { status: { in: STATUS_ASSINATURA_HISTORICO_EXTERNO } },
                { usosConsumidos: { gt: 0 } },
              ],
            },
          },
        },
      },
    },
  });

  if (!existente) {
    return NextResponse.json({ error: "Plano não encontrado." }, { status: 404 });
  }

  if (planoTemHistoricoExterno(existente._count.assinaturas)) {
    return NextResponse.json(
      { error: MENSAGEM_EXCLUSAO_HISTORICO_EXTERNO },
      { status: 400 },
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.planoAssinatura.deleteMany({
      where: {
        planoId: id,
        status: "CANCELADA",
        usosConsumidos: 0,
      },
    });
    await tx.plano.delete({ where: { id } });
  });

  return NextResponse.json({ success: true });
}
