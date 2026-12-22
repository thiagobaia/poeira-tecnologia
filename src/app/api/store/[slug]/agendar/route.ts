import {
  criarAgendamentoStore,
  criarEstadiaStore,
  listarSlotsStore,
  storeAgendarSchema,
  storeEstadiaSchema,
} from "@/lib/store-agendamento";
import { resolveStoreTenant } from "@/lib/store-tenant";
import { simularAgendamentoDemo } from "@/lib/contato-frio-server";
import { NextResponse } from "next/server";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const bodyObj =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const unidadeId =
    (typeof bodyObj.unidadeId === "string" ? bodyObj.unidadeId : null) ??
    searchParams.get("unidadeId");

  const tenant = await resolveStoreTenant(slug, unidadeId);
  if (!tenant) {
    return NextResponse.json({ error: "Negócio não encontrado." }, { status: 404 });
  }

  // Demo do contato frio: o fluxo vai até o fim, mas nada é gravado.
  if (tenant.isDemo) {
    const dateKey = String(bodyObj.dateKey ?? bodyObj.checkinKey ?? "");
    const horaInicio = String(bodyObj.horaInicio ?? bodyObj.checkinHora ?? "09:00");
    const servicoIds = Array.isArray(bodyObj.servicoIds)
      ? bodyObj.servicoIds.map(String)
      : bodyObj.servicoId
        ? [String(bodyObj.servicoId)]
        : [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !/^\d{2}:\d{2}$/.test(horaInicio)) {
      return NextResponse.json({ error: "Escolha dia e horário." }, { status: 400 });
    }
    const agendamento = await simularAgendamentoDemo({
      unidadeId: tenant.unidadeId,
      servicoIds,
      profissionalId:
        typeof bodyObj.profissionalId === "string" && bodyObj.profissionalId !== "qualquer"
          ? bodyObj.profissionalId
          : null,
      dateKey,
      horaInicio,
    });
    return NextResponse.json({ ok: true, demo: true, agendamento });
  }

  // Hotel e creche: reserva por datas, sem profissional nem horário de grade.
  if (bodyObj.estadia === true) {
    const estadia = storeEstadiaSchema.safeParse(bodyObj);
    if (!estadia.success) {
      return NextResponse.json(
        { error: estadia.error.issues[0]?.message ?? "Verifique os dados da reserva." },
        { status: 400 },
      );
    }
    const reserva = await criarEstadiaStore({
      accountId: tenant.accountId,
      scopeWhere: tenant.scopeWhere,
      unidadeId: tenant.unidadeId,
      input: estadia.data,
      clienteId: null,
    });
    if (!reserva.ok) {
      return NextResponse.json({ error: reserva.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, agendamento: reserva });
  }

  const parsed = storeAgendarSchema.safeParse(bodyObj);
  if (!parsed.success) {
    const first =
      parsed.error.issues[0]?.message ?? "Verifique os dados do agendamento.";
    return NextResponse.json({ error: first }, { status: 400 });
  }

  const input = parsed.data;
  let profissionalResolvidoId: string | null = null;

  if (!input.profissionalId || input.profissionalId === "qualquer") {
    const { slotProfissionais } = await listarSlotsStore({
      accountId: tenant.accountId,
      scopeWhere: tenant.scopeWhere,
      unidadeId: tenant.unidadeId,
      profissionalId: null,
      dateKey: input.dateKey,
      servicoIds: input.servicoIds,
    });
    profissionalResolvidoId =
      slotProfissionais?.[input.horaInicio] ?? null;
  }

  const result = await criarAgendamentoStore({
    accountId: tenant.accountId,
    scopeWhere: tenant.scopeWhere,
    unidadeId: tenant.unidadeId,
    nicho: tenant.nicho,
    input,
    profissionalResolvidoId,
    clienteId: null,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    agendamento: result,
  });
}
