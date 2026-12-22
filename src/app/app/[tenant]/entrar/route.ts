import { signIn } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { caminhoInternoSeguro } from "@/lib/redirect-interno";
import { getUnidadeCookieOptions, UNIDADE_COOKIE_NAME } from "@/lib/unidade-cookie";
import { NextResponse, type NextRequest } from "next/server";

/**
 * {slug}.poeira.tech/entrar?passe=…: troca o passe de uso único (gerado em
 * poeira.tech, ver actions/auth/painel-handoff) pela sessão deste host e
 * segue pro painel. Passe inválido ou vencido cai no login do tenant.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenant: string }> },
) {
  const { tenant } = await params;
  const slug = tenant.trim().toLowerCase();
  const passe = request.nextUrl.searchParams.get("passe") ?? "";
  const destino =
    caminhoInternoSeguro(request.nextUrl.searchParams.get("destino")) ?? "/painel";

  const host = request.headers.get("host") ?? request.nextUrl.host;
  const proto =
    request.headers.get("x-forwarded-proto") ??
    request.nextUrl.protocol.replace(":", "");
  const origem = `${proto}://${host}`;

  try {
    await signIn("handoff", { passe, tenantSlug: slug, redirect: false });
  } catch {
    return NextResponse.redirect(new URL("/login", origem));
  }

  // Mesmo efeito do login do tenant: o guia da página pública não aparece mais.
  await prisma.unidade
    .updateMany({
      where: { subdominio: { slug }, dicaSitePublicoVistaEm: null },
      data: { dicaSitePublicoVistaEm: new Date() },
    })
    .catch(() => undefined);

  const resposta = NextResponse.redirect(new URL(destino, origem));
  // Endereço com mais de uma unidade: já abre na escolhida.
  const unidadeId = request.nextUrl.searchParams.get("unidade");
  if (unidadeId) {
    const unidade = await prisma.unidade.findFirst({
      where: { id: unidadeId, ativa: true, subdominio: { slug } },
      select: { id: true },
    });
    if (unidade) resposta.cookies.set(UNIDADE_COOKIE_NAME, unidade.id, getUnidadeCookieOptions());
  }
  return resposta;
}
