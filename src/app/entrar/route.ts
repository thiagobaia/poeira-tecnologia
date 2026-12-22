import { signIn } from "@/lib/auth";
import { PASSE_RAIZ } from "@/lib/painel-handoff";
import { caminhoInternoSeguro } from "@/lib/redirect-interno";
import { NextResponse, type NextRequest } from "next/server";

/**
 * poeira.tech/entrar?passe=…: o caminho de volta do handoff — quem está
 * logado no painel do subdomínio chega aqui (ver app/[tenant]/assinar) e
 * entra no site institucional sem digitar a senha de novo.
 */
export async function GET(request: NextRequest) {
  const passe = request.nextUrl.searchParams.get("passe") ?? "";
  const destino =
    caminhoInternoSeguro(request.nextUrl.searchParams.get("destino")) ?? "/dashboard";

  const host = request.headers.get("host") ?? request.nextUrl.host;
  const proto =
    request.headers.get("x-forwarded-proto") ??
    request.nextUrl.protocol.replace(":", "");
  const origem = `${proto}://${host}`;

  try {
    await signIn("handoff", { passe, tenantSlug: PASSE_RAIZ, redirect: false });
  } catch {
    return NextResponse.redirect(
      new URL(`/login?redirect=${encodeURIComponent(destino)}`, origem),
    );
  }
  return NextResponse.redirect(new URL(destino, origem));
}
