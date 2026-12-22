import { prisma } from "@/lib/prisma";
import { requireAfiliadoApi } from "@/lib/afiliado-api";
import {
  TIPOS_ORIGEM_COMISSAO,
  type TipoOrigemComissao,
} from "@/lib/afiliado-ref";
import { NextResponse } from "next/server";

function periodoInicio(periodo: string): Date | null {
  const agora = new Date();
  if (periodo === "30") {
    const d = new Date(agora);
    d.setDate(d.getDate() - 30);
    return d;
  }
  if (periodo === "90") {
    const d = new Date(agora);
    d.setDate(d.getDate() - 90);
    return d;
  }
  if (periodo === "365") {
    const d = new Date(agora);
    d.setFullYear(d.getFullYear() - 1);
    return d;
  }
  return null;
}

export async function GET(request: Request) {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const periodo = searchParams.get("periodo") ?? "all";
  const categoriaRaw = searchParams.get("categoria") ?? "TODAS";
  const categoria = TIPOS_ORIGEM_COMISSAO.includes(
    categoriaRaw as TipoOrigemComissao,
  )
    ? (categoriaRaw as TipoOrigemComissao)
    : "TODAS";

  const desde = periodoInicio(periodo);
  const whereBase = {
    afiliadoId: ctx.afiliado.id,
    ...(desde ? { createdAt: { gte: desde } } : {}),
  };

  const comissoes = await prisma.comissao.findMany({
    where: {
      ...whereBase,
      ...(categoria === "TODAS" ? {} : { tipoOrigem: categoria }),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      tipoOrigem: true,
      valorPago: true,
      percentualComissao: true,
      valorComissao: true,
      status: true,
      createdAt: true,
      mesReferencia: true,
      anoReferencia: true,
    },
  });

  const agregadas = await prisma.comissao.groupBy({
    by: ["tipoOrigem"],
    where: whereBase,
    _sum: { valorComissao: true },
  });

  const porCategoria = {
    NICHO: 0,
    FERRAMENTA: 0,
    SERVICO: 0,
  };
  for (const row of agregadas) {
    const tipo = row.tipoOrigem as TipoOrigemComissao;
    if (tipo in porCategoria) {
      porCategoria[tipo] = Number(row._sum.valorComissao ?? 0);
    }
  }

  const totalConsolidado =
    porCategoria.NICHO + porCategoria.FERRAMENTA + porCategoria.SERVICO;

  return NextResponse.json({
    comissoes: comissoes.map((c) => ({
      id: c.id,
      tipoOrigem: c.tipoOrigem,
      valorPago: Number(c.valorPago),
      percentualComissao: Number(c.percentualComissao),
      valorComissao: Number(c.valorComissao),
      status: c.status,
      createdAt: c.createdAt.toISOString(),
      mesReferencia: c.mesReferencia,
      anoReferencia: c.anoReferencia,
    })),
    porCategoria,
    totalConsolidado,
  });
}
