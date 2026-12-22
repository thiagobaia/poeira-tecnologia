import { prisma } from "@/lib/prisma";
import { requireAfiliadoApi } from "@/lib/afiliado-api";
import { getPlatformConfig } from "@/lib/platform-config";
import { NextResponse } from "next/server";

export async function GET() {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const cupons = await prisma.cupom.findMany({
    where: { afiliadoId: ctx.afiliado.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    cupons: cupons.map((c) => ({
      id: c.id,
      codigo: c.codigo,
      desconto: Number(c.desconto),
      ativo: c.ativo,
      totalUsos: c.totalUsos,
      totalVendas: c.totalVendas,
    })),
  });
}

export async function POST(request: Request) {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await request.json();
  const codigo =
    typeof body.codigo === "string" ? body.codigo.trim().toUpperCase() : "";
  const desconto = Number(body.desconto);
  const platform = await getPlatformConfig();
  const descontoMaximo = Math.min(
    Number(ctx.afiliado.descontoMaximoCupom),
    platform.descontoMaximoCupom,
  );

  if (!codigo) {
    return NextResponse.json({ error: "Informe o código do cupom." }, { status: 400 });
  }

  if (!Number.isFinite(desconto) || desconto < 1 || desconto > descontoMaximo) {
    return NextResponse.json(
      { error: `Desconto deve ser entre 1% e ${descontoMaximo}%.` },
      { status: 400 },
    );
  }

  const existente = await prisma.cupom.findUnique({ where: { codigo } });
  if (existente) {
    return NextResponse.json({ error: "Este código já está em uso." }, { status: 400 });
  }

  const cupom = await prisma.cupom.create({
    data: {
      afiliadoId: ctx.afiliado.id,
      codigo,
      desconto,
    },
  });

  return NextResponse.json({
    cupom: {
      id: cupom.id,
      codigo: cupom.codigo,
      desconto: Number(cupom.desconto),
      ativo: cupom.ativo,
      totalUsos: cupom.totalUsos,
      totalVendas: cupom.totalVendas,
    },
  });
}
