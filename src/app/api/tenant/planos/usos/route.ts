import { resolvePlanosTenant } from "@/lib/planos-api-server";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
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
  const { searchParams } = new URL(request.url);
  const assinaturaId = searchParams.get("assinaturaId")?.trim();

  const usos = await prisma.planoUso.findMany({
    where: {
      assinatura: scopeWhere,
      ...(assinaturaId ? { assinaturaId } : {}),
    },
    include: {
      assinatura: {
        include: {
          cliente: { select: { id: true, nome: true } },
          plano: { select: { id: true, nome: true } },
        },
      },
      agendamento: {
        select: {
          id: true,
          dataHoraInicio: true,
          servico: { select: { nome: true } },
        },
      },
    },
    orderBy: { consumidoEm: "desc" },
    take: 200,
  });

  const servicoIds = usos.map((u) => u.servicoId).filter((id): id is string => Boolean(id));
  const servicos =
    servicoIds.length > 0
      ? await prisma.servico.findMany({
          where: { id: { in: servicoIds } },
          select: { id: true, nome: true },
        })
      : [];
  const servicoMap = new Map(servicos.map((s) => [s.id, s.nome]));

  return NextResponse.json({
    usos: usos.map((u) => ({
      id: u.id,
      consumidoEm: u.consumidoEm.toISOString(),
      cliente: {
        id: u.assinatura.cliente.id,
        nome: u.assinatura.cliente.nome,
      },
      plano: {
        id: u.assinatura.plano.id,
        nome: u.assinatura.plano.nome,
      },
      servico: u.servicoId
        ? {
            id: u.servicoId,
            nome:
              servicoMap.get(u.servicoId) ??
              u.agendamento?.servico?.nome ??
              "Serviço",
          }
        : null,
      agendamento: u.agendamento
        ? {
            id: u.agendamento.id,
            dataHoraInicio: u.agendamento.dataHoraInicio.toISOString(),
          }
        : null,
      assinaturaId: u.assinaturaId,
    })),
  });
}
