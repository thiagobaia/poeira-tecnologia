import { prisma } from "@/lib/prisma";
import { requireAfiliadoApi } from "@/lib/afiliado-api";
import { getPlatformConfig } from "@/lib/platform-config";
import { NextResponse } from "next/server";

export async function GET() {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const config = await getPlatformConfig();

  const saques = await prisma.saque.findMany({
    where: { afiliadoId: ctx.afiliado.id },
    orderBy: { solicitadoEm: "desc" },
  });

  return NextResponse.json({
    taxaSaque: config.taxaSaque,
    valorMinimoSaque: config.valorMinimoSaque,
    saques: saques.map((s) => ({
      id: s.id,
      valorSolicitado: Number(s.valorSolicitado),
      valorLiquido: Number(s.valorLiquido),
      taxaSaque: Number(s.taxaSaque),
      status: s.status,
      solicitadoEm: s.solicitadoEm.toISOString(),
      pagoEm: s.pagoEm?.toISOString() ?? null,
    })),
  });
}

export async function POST() {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const config = await getPlatformConfig();
  const taxa = config.taxaSaque;
  const minimo = config.valorMinimoSaque;
  const disponivel = Number(ctx.afiliado.totalComissaoDisponivel);

  if (disponivel < minimo) {
    return NextResponse.json(
      {
        error: `Saldo mínimo para saque: R$ ${minimo.toFixed(2).replace(".", ",")}`,
      },
      { status: 400 },
    );
  }

  const valorLiquido = disponivel - taxa;

  const saque = await prisma.$transaction(async (tx) => {
    const criado = await tx.saque.create({
      data: {
        afiliadoId: ctx.afiliado.id,
        valorSolicitado: disponivel,
        taxaSaque: taxa,
        valorLiquido,
        pixChave: ctx.afiliado.pixChave ?? "",
        pixTipo: ctx.afiliado.pixTipo ?? "email",
        status: "SOLICITADO",
      },
    });

    await tx.afiliado.update({
      where: { id: ctx.afiliado.id },
      data: { totalComissaoDisponivel: 0 },
    });

    return criado;
  });

  return NextResponse.json({
    saque: {
      id: saque.id,
      valorSolicitado: Number(saque.valorSolicitado),
      valorLiquido: Number(saque.valorLiquido),
      taxaSaque: Number(saque.taxaSaque),
      status: saque.status,
      solicitadoEm: saque.solicitadoEm.toISOString(),
      pagoEm: saque.pagoEm?.toISOString() ?? null,
    },
  });
}
