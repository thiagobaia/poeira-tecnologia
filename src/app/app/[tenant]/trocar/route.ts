import { urlAbrirUnidade } from "@/lib/abrir-unidade";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { NextResponse, type NextRequest } from "next/server";

/** /trocar?unidade=…: abre outra unidade da mesma conta sem novo login. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenant: string }> },
) {
  const { tenant } = await params;
  const host = request.headers.get("host");
  const url = await urlAbrirUnidade(request.nextUrl.searchParams.get("unidade") ?? "", host);
  const proto =
    request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const volta = resolveTenantHref(getTenantBasePath(tenant, request.headers, host), "/painel");
  return NextResponse.redirect(url ?? new URL(volta, `${proto}://${host}`));
}
