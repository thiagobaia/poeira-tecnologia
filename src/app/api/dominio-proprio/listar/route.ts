import { auth } from "@/lib/auth";
import {
  capacidadeDominiosResposta,
  serializarDominio,
  sincronizarDominiosPendentes,
} from "@/lib/dominio-proprio-server";
import { prisma } from "@/lib/prisma";
import { DominioStatus } from "@/generated/prisma/client";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const accountId = session.user.accountId;

  await sincronizarDominiosPendentes(accountId);

  const [dominios, capacidade, unidades] = await Promise.all([
    prisma.dominioCustom.findMany({
      where: {
        accountId,
        dominioStatus: { not: DominioStatus.DESCONECTADO },
      },
      orderBy: { criadoEm: "asc" },
      include: {
        unidades: {
          include: {
            unidade: {
              select: {
                id: true,
                nome: true,
                nicho: true,
                subdominio: { select: { slug: true } },
              },
            },
          },
        },
      },
    }),
    capacidadeDominiosResposta(accountId),
    prisma.unidade.findMany({
      where: { accountId },
      select: {
        id: true,
        nome: true,
        nicho: true,
        principal: true,
        subdominioId: true,
        subdominio: { select: { slug: true } },
      },
      orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
    }),
  ]);

  return NextResponse.json({
    capacidade,
    dominios: dominios.map((d) => serializarDominio(d)),
    unidades: unidades.map((u) => ({
      id: u.id,
      nome: u.nome,
      nicho: u.nicho,
      principal: u.principal,
      subdominioId: u.subdominioId,
      slug: u.subdominio?.slug ?? null,
    })),
  });
}
