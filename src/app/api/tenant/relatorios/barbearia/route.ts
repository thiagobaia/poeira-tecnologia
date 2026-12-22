import { auth } from "@/lib/auth";
import { montarRelatorio } from "@/lib/relatorios/barbearia-relatorio";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  return NextResponse.json(
    await montarRelatorio({
      accountId: session.user.accountId,
      de: searchParams.get("dataInicio"),
      ate: searchParams.get("dataFim"),
      profissionalId: searchParams.get("profissionalId") || null,
    }),
  );
}
