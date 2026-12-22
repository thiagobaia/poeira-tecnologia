import { lookupTenantAccount } from "@/lib/tenant-auth";
import { resolveTenantSlugFromRequest } from "@/lib/tenant-custom-domain";
import {
  getUnidadeCookieOptions,
  UNIDADE_COOKIE_NAME,
} from "@/lib/unidade-cookie";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  let body: { unidadeId?: string };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body inválido." }, { status: 400 });
  }

  const unidadeId = body.unidadeId?.trim();

  if (!unidadeId) {
    return NextResponse.json({ error: "unidadeId obrigatório." }, { status: 400 });
  }

  const host = request.headers.get("host");
  const tenant = await resolveTenantSlugFromRequest(host, request.headers);

  if (!tenant) {
    return NextResponse.json({ error: "Tenant não encontrado." }, { status: 400 });
  }

  const result = await lookupTenantAccount(tenant);
  const account = result?.account;

  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
  }

  const unidade = await prisma.unidade.findFirst({
    where: {
      id: unidadeId,
      accountId: account.id,
      ativa: true,
      subdominio: { slug: tenant },
    },
    select: { id: true },
  });

  if (!unidade) {
    return NextResponse.json({ error: "Unidade inválida." }, { status: 404 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(UNIDADE_COOKIE_NAME, unidade.id, getUnidadeCookieOptions());

  return response;
}
