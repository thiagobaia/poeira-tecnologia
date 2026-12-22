import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";

const schema = z.object({
  nota: z.number().int().min(1).max(5),
  comentario: z
    .string()
    .trim()
    .max(2000)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

type ContextoOk = {
  ok: true;
  accountId: string;
  ferramenta: { id: string; slug: string };
};

async function contextoAvaliacao(
  slug: string,
): Promise<ContextoOk | { ok: false; response: NextResponse }> {
  const session = await auth();
  const accountId = session?.user?.accountId;
  if (!accountId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Faça login para avaliar." }, { status: 401 }),
    };
  }

  const ferramenta = await prisma.ferramenta.findUnique({
    where: { slug, ativa: true },
    select: { id: true, slug: true },
  });
  if (!ferramenta) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Ferramenta não encontrada." }, { status: 404 }),
    };
  }

  const compra = await prisma.compraFerramenta.findFirst({
    where: { accountId, ferramentaId: ferramenta.id, status: "PAGO" },
    select: { id: true },
  });
  if (!compra) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Só quem comprou a ferramenta pode avaliar." },
        { status: 403 },
      ),
    };
  }

  return { ok: true, accountId, ferramenta };
}

async function lerBody(request: Request) {
  try {
    return schema.safeParse(await request.json());
  } catch {
    return schema.safeParse(null);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const ctx = await contextoAvaliacao(slug);
  if (!ctx.ok) return ctx.response;

  const parsed = await lerBody(request);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const existente = await prisma.avaliacaoFerramenta.findFirst({
    where: { ferramentaId: ctx.ferramenta.id, accountId: ctx.accountId },
    select: { id: true },
  });
  if (existente) {
    return NextResponse.json(
      { error: "Você já avaliou esta ferramenta." },
      { status: 409 },
    );
  }

  await prisma.avaliacaoFerramenta.create({
    data: {
      ferramentaId: ctx.ferramenta.id,
      accountId: ctx.accountId,
      nota: parsed.data.nota,
      comentario: parsed.data.comentario,
    },
  });
  revalidatePath(`/ferramentas/${ctx.ferramenta.slug}`);
  revalidatePath("/ferramentas");
  return NextResponse.json({ ok: true });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const ctx = await contextoAvaliacao(slug);
  if (!ctx.ok) return ctx.response;

  const parsed = await lerBody(request);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const existente = await prisma.avaliacaoFerramenta.findFirst({
    where: { ferramentaId: ctx.ferramenta.id, accountId: ctx.accountId },
    select: { id: true },
  });
  if (!existente) {
    return NextResponse.json(
      { error: "Avaliação não encontrada." },
      { status: 404 },
    );
  }

  await prisma.avaliacaoFerramenta.update({
    where: { id: existente.id },
    data: {
      nota: parsed.data.nota,
      comentario: parsed.data.comentario,
    },
  });
  revalidatePath(`/ferramentas/${ctx.ferramenta.slug}`);
  revalidatePath("/ferramentas");
  return NextResponse.json({ ok: true });
}
