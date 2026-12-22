import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/**
 * Estado da ferramenta para quem está logado (a página é estática):
 * se a conta já comprou e qual é a avaliação dela.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const session = await auth();
  const accountId = session?.user?.accountId ?? null;
  const vazio = { jaComprou: false, minhaAvaliacao: null };
  if (!accountId) {
    return NextResponse.json(vazio, { headers: { "Cache-Control": "private, no-store" } });
  }
  const ferramenta = await prisma.ferramenta.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!ferramenta) {
    return NextResponse.json(vazio, { headers: { "Cache-Control": "private, no-store" } });
  }
  const [compra, avaliacao] = await Promise.all([
    prisma.compraFerramenta.findFirst({
      where: { accountId, ferramentaId: ferramenta.id, status: "PAGO" },
      select: { id: true },
    }),
    prisma.avaliacaoFerramenta.findFirst({
      where: { accountId, ferramentaId: ferramenta.id },
      select: { id: true, nota: true, comentario: true },
    }),
  ]);
  return NextResponse.json(
    { jaComprou: Boolean(compra), minhaAvaliacao: avaliacao },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
