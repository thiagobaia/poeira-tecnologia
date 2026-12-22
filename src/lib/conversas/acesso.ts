import "server-only";

import { requireTenantUserApi } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getUnidadeIdForCreate } from "@/lib/unidade-scope";
import { NextResponse } from "next/server";

export const erro = (mensagem: string, status: number) => NextResponse.json({ erro: mensagem }, { status });

/** Dono logado + unidade escolhida no painel. null = sem acesso. */
export async function acessoConversas(request: Request) {
  const tenant = new URL(request.url).searchParams.get("tenant")?.trim();
  if (!tenant) return null;
  const auth = await requireTenantUserApi(tenant);
  if (!auth) return null;
  const unidadeId = await getUnidadeIdForCreate(auth.account.id);
  if (!unidadeId) return null;
  return { accountId: auth.account.id, unidadeId, autorNome: auth.session.user?.name ?? null };
}

/** A conversa só abre para a unidade dela. */
export async function conversaDaUnidade(id: string, unidadeId: string) {
  return prisma.conversaWa.findFirst({ where: { id, unidadeId } });
}
