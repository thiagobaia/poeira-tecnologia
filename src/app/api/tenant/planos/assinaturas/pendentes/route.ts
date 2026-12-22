import { resolvePlanosTenant } from "@/lib/planos-api-server";
import { serializeAssinatura } from "@/lib/planos-server";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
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

  const assinaturas = await prisma.planoAssinatura.findMany({
    where: { ...scopeWhere, status: "PENDENTE" },
    include: assinaturaInclude,
    orderBy: { criadoEm: "asc" },
  });

  return NextResponse.json({
    assinaturas: assinaturas.map((a) => serializeAssinatura(a)),
    pendentes: assinaturas.length,
  });
}
