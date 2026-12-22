import { endOfDayBR, formatarHora, startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { getNomeServicos } from "@/lib/agendamento-servicos";
import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { scopeId, scopeType } = await resolveQueryScope(auth.account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const hoje = toDateKeyBR(new Date());
  const inicio = startOfDayBR(hoje);
  const fim = endOfDayBR(hoje);

  const agendamentos = await prisma.agendamento.findMany({
    where: {
      ...scopeWhere,
      dataHoraInicio: { gte: inicio, lte: fim },
      status: "COMPARECEU",
      vendasProduto: { none: {} },
    },
    include: {
      cliente: { select: { nome: true } },
      profissional: { select: { nome: true } },
      servico: { select: { nome: true } },
    },
    orderBy: { dataHoraInicio: "asc" },
  });

  return NextResponse.json({
    agendamentos: agendamentos.map((a) => ({
      id: a.id,
      horario: formatarHora(a.dataHoraInicio),
      clienteNome: a.cliente.nome,
      profissionalNome: a.profissional.nome,
      servicoNome: getNomeServicos(a),
      clienteId: a.clienteId,
    })),
  });
}
