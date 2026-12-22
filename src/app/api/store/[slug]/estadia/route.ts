import { toDateKeyBR } from "@/lib/agenda-date";
import { disponibilidadeEstadiaStore } from "@/lib/store-agendamento";
import { resolveStoreTenant } from "@/lib/store-tenant";
import { NextResponse } from "next/server";

type RouteContext = { params: Promise<{ slug: string }> };

/** Vagas livres por dia (hotel por noite, creche por dia) pro site do tutor. */
export async function GET(request: Request, context: RouteContext) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);
  const tenant = await resolveStoreTenant(slug, searchParams.get("unidadeId"));
  if (!tenant?.unidadeId) {
    return NextResponse.json({ error: "Negócio não encontrado." }, { status: 404 });
  }
  const servicoId = searchParams.get("servicoId") ?? "";
  const hojeKey = toDateKeyBR(new Date());
  const inicio = searchParams.get("inicio");
  const inicioKey = inicio && /^\d{4}-\d{2}-\d{2}$/.test(inicio) && inicio >= hojeKey ? inicio : hojeKey;
  const dias = Math.min(Math.max(Number(searchParams.get("dias")) || 60, 1), 120);

  const result = await disponibilidadeEstadiaStore({
    unidadeId: tenant.unidadeId,
    scopeWhere: tenant.scopeWhere,
    servicoId,
    inicioKey,
    dias,
  });
  if (!result) {
    return NextResponse.json({ error: "Serviço não encontrado." }, { status: 404 });
  }
  return NextResponse.json(result);
}
