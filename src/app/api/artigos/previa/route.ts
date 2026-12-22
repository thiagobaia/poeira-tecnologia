import { auth } from "@/lib/auth";
import { hrefArtigo, SLUG_ARTIGO_REGEX } from "@/lib/artigos";
import { draftMode } from "next/headers";
import { NextResponse } from "next/server";

/**
 * Prévia de rascunho/agendado: a página do artigo é estática, então o admin
 * liga o draft mode (cookie) e ela passa a renderizar na hora, com rascunhos.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") ?? "";
  const session = await auth();
  if (session?.user?.role !== "SUPER_ADMIN" || !SLUG_ARTIGO_REGEX.test(slug)) {
    return new NextResponse("Não autorizado", { status: 401 });
  }
  (await draftMode()).enable();
  return NextResponse.redirect(new URL(hrefArtigo(slug), request.url));
}
