import { listarSlotsStore } from "@/lib/store-agendamento";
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

  const dateKey = searchParams.get("data");
  const profissionalId = searchParams.get("profissionalId");
  const servicoIdUnico = searchParams.get("servicoId");
  const servicoIdsRaw = searchParams.get("servicoIds") ?? "";
  const servicoIds = [
    ...servicoIdsRaw
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
    ...(servicoIdUnico?.trim() ? [servicoIdUnico.trim()] : []),
  ].filter((id, index, all) => all.indexOf(id) === index);

  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return NextResponse.json({ error: "Data inválida." }, { status: 400 });
  }

  if (servicoIds.length === 0) {
    return NextResponse.json(
      { error: "Informe ao menos um serviço." },
      { status: 400 },
    );
  }

  const result = await listarSlotsStore({
    accountId: tenant.accountId,
    scopeWhere: tenant.scopeWhere,
    unidadeId: tenant.unidadeId,
    profissionalId:
      profissionalId && profissionalId !== "qualquer" ? profissionalId : null,
    dateKey,
    servicoIds,
  });

  return NextResponse.json(result);
}
