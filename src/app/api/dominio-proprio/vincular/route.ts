import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const accountId = session.user.accountId;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const dominioCustomId =
    typeof (body as { dominioCustomId?: unknown }).dominioCustomId === "string"
      ? (body as { dominioCustomId: string }).dominioCustomId
      : "";
  const unidadeIdsRaw = (body as { unidadeIds?: unknown }).unidadeIds;
  const unidadeIds = Array.isArray(unidadeIdsRaw)
    ? unidadeIdsRaw.filter((id): id is string => typeof id === "string")
    : [];

  if (!dominioCustomId) {
    return NextResponse.json({ error: "Informe o domínio." }, { status: 400 });
  }

  if (unidadeIds.length === 0) {
    return NextResponse.json(
      { error: "Selecione ao menos uma unidade." },
      { status: 400 },
    );
  }

  const dominio = await prisma.dominioCustom.findFirst({
    where: { id: dominioCustomId, accountId },
    select: { id: true },
  });

  if (!dominio) {
    return NextResponse.json({ error: "Domínio não encontrado." }, { status: 404 });
  }

  const unidades = await prisma.unidade.findMany({
    where: { id: { in: unidadeIds }, accountId },
    select: { id: true, subdominioId: true },
  });

  if (unidades.length !== unidadeIds.length) {
    return NextResponse.json(
      { error: "Uma ou mais unidades não pertencem à sua conta." },
      { status: 400 },
    );
  }

  const semSubdominio = unidades.filter((u) => !u.subdominioId);
  if (semSubdominio.length > 0) {
    return NextResponse.json(
      {
        error:
          "Todas as unidades precisam ter subdomínio Poeira Tecnologia antes de vincular um domínio.",
      },
      { status: 400 },
    );
  }

  const jaVinculadasOutro = await prisma.dominioUnidade.findMany({
    where: {
      unidadeId: { in: unidadeIds },
      dominioCustomId: { not: dominioCustomId },
      dominioCustom: { accountId },
    },
    include: {
      unidade: { select: { nome: true } },
      dominioCustom: { select: { dominio: true } },
    },
  });

  if (jaVinculadasOutro.length > 0) {
    const nomes = jaVinculadasOutro
      .map((v) => v.unidade.nome)
      .join(", ");
    return NextResponse.json(
      {
        error: `Estas unidades já estão vinculadas a outro domínio: ${nomes}`,
      },
      { status: 409 },
    );
  }

  const vinculos = await Promise.all(
    unidadeIds.map((unidadeId) =>
      prisma.dominioUnidade.upsert({
        where: {
          dominioCustomId_unidadeId: { dominioCustomId, unidadeId },
        },
        create: { dominioCustomId, unidadeId },
        update: {},
        include: {
          unidade: {
            select: {
              id: true,
              nome: true,
              subdominio: { select: { slug: true } },
            },
          },
        },
      }),
    ),
  );

  return NextResponse.json({
    sucesso: true,
    vinculos: vinculos.map((v) => ({
      id: v.unidade.id,
      nome: v.unidade.nome,
      slug: v.unidade.subdominio?.slug ?? null,
      vinculadoEm: v.vinculadoEm.toISOString(),
    })),
  });
}
