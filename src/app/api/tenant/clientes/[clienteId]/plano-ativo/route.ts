import { requireTenantUserApi } from "@/lib/auth-guards";
import {
  calcDiasRestantes,
  calcUsosRestantes,
  expirarAssinaturasVencidas,
} from "@/lib/planos-server";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type PlanoStatus = "ATIVA" | "VENCIDA" | "LIMITE_ATINGIDO";

async function resolveTenant(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenant = searchParams.get("tenant")?.trim();
  if (!tenant) return null;
  return requireTenantUserApi(tenant);
}

function calcularStatusPlano(
  assinatura: {
    status: string;
    fimEm: Date | null;
    usosConsumidos: number;
    plano: { limiteUsos: number | null };
  },
  now: Date,
): PlanoStatus {
  if (assinatura.fimEm && assinatura.fimEm < now) {
    return "VENCIDA";
  }

  const limiteUsos = assinatura.plano.limiteUsos;
  if (limiteUsos != null && assinatura.usosConsumidos >= limiteUsos) {
    return "LIMITE_ATINGIDO";
  }

  if (assinatura.status !== "ATIVA") {
    return "VENCIDA";
  }

  return "ATIVA";
}

export async function GET(
  request: Request,
  context: { params: Promise<{ clienteId: string }> },
) {
  const auth = await resolveTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const { clienteId } = await context.params;
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const clienteScopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);
  const now = new Date();

  const cliente = await prisma.cliente.findFirst({
    where: { id: clienteId, ...clienteScopeWhere },
    select: { id: true },
  });

  if (!cliente) {
    return NextResponse.json({ error: "Cliente não encontrado." }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await expirarAssinaturasVencidas(tx, scopeWhere);
  });

  const assinatura = await prisma.planoAssinatura.findFirst({
    where: {
      ...scopeWhere,
      clienteId,
      status: "ATIVA",
    },
    include: {
      plano: {
        include: {
          servicos: {
            include: { servico: { select: { id: true, nome: true } } },
          },
        },
      },
    },
    orderBy: { fimEm: "desc" },
  });

  if (!assinatura) {
    return NextResponse.json({ temPlano: false });
  }

  const limiteUsos = assinatura.plano.limiteUsos;
  const usosConsumidos = assinatura.usosConsumidos;
  const usosRestantes = calcUsosRestantes(limiteUsos, usosConsumidos);
  const diasRestantes = calcDiasRestantes(assinatura.fimEm, now) ?? 0;
  const status = calcularStatusPlano(assinatura, now);

  return NextResponse.json({
    temPlano: true,
    planoId: assinatura.planoId,
    planoNome: assinatura.plano.nome,
    servicosCobertosIds: assinatura.plano.servicos.map((ps) => ps.servico.id),
    servicosCobertos: assinatura.plano.servicos.map((ps) => ps.servico.nome),
    usosConsumidos,
    limiteUsos,
    usosRestantes,
    fimEm: assinatura.fimEm?.toISOString() ?? null,
    diasRestantes,
    status,
  });
}
