import { listarPetsStorePorTelefone } from "@/lib/store-agendamento";
import { resolveStoreTenant } from "@/lib/store-tenant";
import { NextResponse } from "next/server";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);
  const tenant = await resolveStoreTenant(slug, searchParams.get("unidadeId"));
  if (!tenant) {
    return NextResponse.json({ error: "Negócio não encontrado." }, { status: 404 });
  }

  const pets = await listarPetsStorePorTelefone({
    accountId: tenant.accountId,
    scopeWhere: tenant.scopeWhere,
    unidadeId: tenant.unidadeId,
    nicho: tenant.nicho,
    telefone: searchParams.get("telefone") ?? "",
  });

  return NextResponse.json({ pets });
}
