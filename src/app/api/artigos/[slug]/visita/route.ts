import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/** Conta uma leitura (a página do artigo é estática; o navegador avisa). */
export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  await prisma.artigo
    .updateMany({
      where: { slug, status: "PUBLICADO" },
      data: { visualizacoes: { increment: 1 } },
    })
    .catch((error) => console.error("[artigos] visualização", error));
  return new NextResponse(null, { status: 204 });
}
