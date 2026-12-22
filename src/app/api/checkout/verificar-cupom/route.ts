import { prisma } from "@/lib/prisma";
import { getPlatformConfig } from "@/lib/platform-config";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const codigo = searchParams.get("codigo")?.toUpperCase();

  if (!codigo) return NextResponse.json({ valido: false });

  const cupom = await prisma.cupom.findFirst({
    where: {
      codigo,
      ativo: true,
      OR: [{ validade: null }, { validade: { gt: new Date() } }],
    },
  });

  if (!cupom) return NextResponse.json({ valido: false });

  if (cupom.limiteUsos && cupom.totalUsos >= cupom.limiteUsos) {
    return NextResponse.json({
      valido: false,
      motivo: "Limite de usos atingido",
    });
  }

  const platform = await getPlatformConfig();
  const descontoRaw = Number(cupom.desconto);
  if (descontoRaw > platform.descontoMaximoCupom) {
    return NextResponse.json({
      valido: false,
      motivo: `Desconto acima do máximo permitido (${platform.descontoMaximoCupom}%)`,
    });
  }

  return NextResponse.json({
    valido: true,
    desconto: descontoRaw,
    codigo: cupom.codigo,
  });
}
