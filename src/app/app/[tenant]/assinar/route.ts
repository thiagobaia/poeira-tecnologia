import { auth } from "@/lib/auth";
import { criarPassePainel, PASSE_RAIZ } from "@/lib/painel-handoff";
import { prisma } from "@/lib/prisma";
import { buildRootOrigin, buildTenantOrigin } from "@/lib/tenant";
import { NextResponse, type NextRequest } from "next/server";

/**
 * {slug}.poeira.tech/assinar?plano=…: o checkout mora em poeira.tech, que
 * não divide login com o subdomínio. Leva o dono já logado (passe de uso
 * único) e com o "voltar" do checkout apontando pro painel dele.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenant: string }> },
) {
  const { tenant } = await params;
  const slug = tenant.trim().toLowerCase();
  const plano = request.nextUrl.searchParams.get("plano") ?? "";
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const raiz = buildRootOrigin(host);
  const checkout = new URL(`/checkout/${encodeURIComponent(plano)}`, raiz);
  checkout.searchParams.set("voltar", `${buildTenantOrigin(slug, host)}/painel`);

  const session = await auth();
  const userId = session?.user?.id;
  const accountId = session?.user?.accountId;
  const doDono =
    userId && accountId && session.user.role === "CLIENT_ADMIN"
      ? await prisma.subdominio.findFirst({
          where: { slug, accountId },
          select: { id: true },
        })
      : null;
  if (!plano || !userId || !accountId || !doDono) {
    return NextResponse.redirect(checkout);
  }

  // Quem foi pro checkout já viu as boas-vindas: na volta, cai direto no painel.
  await prisma.unidade
    .updateMany({
      where: { subdominio: { slug }, accountId, primeiraEntradaEm: null },
      data: { primeiraEntradaEm: new Date() },
    })
    .catch(() => undefined);

  const entrar = new URL("/entrar", raiz);
  entrar.searchParams.set("passe", criarPassePainel(userId, PASSE_RAIZ));
  entrar.searchParams.set("destino", `${checkout.pathname}${checkout.search}`);
  return NextResponse.redirect(entrar);
}
