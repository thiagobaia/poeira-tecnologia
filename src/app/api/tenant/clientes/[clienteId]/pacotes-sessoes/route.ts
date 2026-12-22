import { resolvePlanosTenant } from "@/lib/planos-api-server";
import { resolvePetshopUnidade } from "@/lib/petshop-scope";
import { buscarPacotesAtivosParaAgendamento } from "@/lib/pacotes-sessoes-server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ clienteId: string }> },
) {
  const auth = await resolvePlanosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }
  const unidade = await resolvePetshopUnidade(auth.account.id);
  if (!unidade) {
    return NextResponse.json({ pacotes: [] });
  }

  const { clienteId } = await context.params;
  const petId = new URL(request.url).searchParams.get("petId");

  const pacotes = await buscarPacotesAtivosParaAgendamento(
    unidade.id,
    clienteId,
    petId,
  );

  return NextResponse.json({ pacotes });
}
