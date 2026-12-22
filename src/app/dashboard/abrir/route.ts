import { urlAbrirUnidade } from "@/lib/abrir-unidade";
import { buildRootOrigin } from "@/lib/tenant";
import { NextResponse, type NextRequest } from "next/server";

/** /dashboard/abrir?unidade=…: "Abrir painel" da conta, já logado na unidade. */
export async function GET(request: NextRequest) {
  const host = request.headers.get("host");
  const url = await urlAbrirUnidade(request.nextUrl.searchParams.get("unidade") ?? "", host);
  return NextResponse.redirect(url ?? new URL("/dashboard", buildRootOrigin(host)));
}
