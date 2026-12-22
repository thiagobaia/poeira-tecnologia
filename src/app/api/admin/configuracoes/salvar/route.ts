import { requireSuperAdminAction } from "@/lib/auth-guards";
import { PLATFORM_CONFIG_ID } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
    const body = (await request.json()) as {
      diasTrial?: number;
      taxaSaque?: number;
      valorMinimoSaque?: number;
      descontoMaximoCupom?: number;
      modoManutencao?: boolean;
      cadastrosAbertosNichos?: boolean;
      cadastrosAbertosFerramentas?: boolean;
      cadastrosAbertosServicos?: boolean;
      nichosDisponiveis?: string[];
    };

    const {
      diasTrial,
      taxaSaque,
      valorMinimoSaque,
      descontoMaximoCupom,
      modoManutencao,
      cadastrosAbertosNichos,
      cadastrosAbertosFerramentas,
      cadastrosAbertosServicos,
      nichosDisponiveis,
    } = body;

    if (
      diasTrial == null ||
      taxaSaque == null ||
      valorMinimoSaque == null ||
      descontoMaximoCupom == null ||
      modoManutencao == null ||
      cadastrosAbertosNichos == null ||
      cadastrosAbertosFerramentas == null ||
      cadastrosAbertosServicos == null ||
      !Array.isArray(nichosDisponiveis)
    ) {
      return NextResponse.json(
        { error: "Preencha todos os campos." },
        { status: 400 },
      );
    }

    if (diasTrial < 1) {
      return NextResponse.json(
        { error: "Dias de trial deve ser pelo menos 1." },
        { status: 400 },
      );
    }

    if (taxaSaque < 0 || valorMinimoSaque < 0 || descontoMaximoCupom < 0) {
      return NextResponse.json(
        { error: "Valores não podem ser negativos." },
        { status: 400 },
      );
    }

    if (descontoMaximoCupom > 100) {
      return NextResponse.json(
        { error: "Desconto máximo do cupom não pode passar de 100%." },
        { status: 400 },
      );
    }

    const nichosValidos = nichosDisponiveis.filter(
      (nicho) =>
        nicho === "BARBEARIA" ||
        nicho === "ACADEMIA" ||
        nicho === "PETSHOP" ||
        nicho === "ESTETICA",
    );

    await prisma.$transaction(async (tx) => {
      await tx.platformConfig.upsert({
        where: { id: PLATFORM_CONFIG_ID },
        update: {
          diasTrial,
          taxaSaque,
          valorMinimoSaque,
          descontoMaximoCupom,
          modoManutencao,
          cadastrosAbertos: cadastrosAbertosNichos,
          cadastrosAbertosNichos,
          cadastrosAbertosFerramentas,
          cadastrosAbertosServicos,
          nichosDisponiveis: nichosValidos,
        },
        create: {
          id: PLATFORM_CONFIG_ID,
          diasTrial,
          taxaSaque,
          valorMinimoSaque,
          descontoMaximoCupom,
          modoManutencao,
          cadastrosAbertos: cadastrosAbertosNichos,
          cadastrosAbertosNichos,
          cadastrosAbertosFerramentas,
          cadastrosAbertosServicos,
          nichosDisponiveis: nichosValidos,
        },
      });

      // Teto global: afiliados acima do novo máximo passam a respeitar o teto.
      await tx.afiliado.updateMany({
        where: { descontoMaximoCupom: { gt: descontoMaximoCupom } },
        data: { descontoMaximoCupom },
      });
    });

    return NextResponse.json({ message: "Configurações salvas" });
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }
}
