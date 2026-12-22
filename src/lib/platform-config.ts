import { prisma } from "@/lib/prisma";
import type { NichoValue } from "@/lib/nicho";
import { isNichoSelecionavelNoCadastro, NICHO_VALUES } from "@/lib/nicho";

export const PLATFORM_CONFIG_ID = "singleton";

export const PLATFORM_CONFIG_DEFAULTS = {
  diasTrial: 7,
  taxaSaque: 2.5,
  valorMinimoSaque: 100,
  descontoMaximoCupom: 5,
  modoManutencao: false,
  cadastrosAbertos: true,
  cadastrosAbertosNichos: true,
  cadastrosAbertosFerramentas: false,
  cadastrosAbertosServicos: false,
  nichosDisponiveis: ["BARBEARIA", "PETSHOP", "ESTETICA"] as string[],
  fundadorEncerrado: false,
};

export type PlatformConfigData = typeof PLATFORM_CONFIG_DEFAULTS;

export type TipoCadastroPublico = "nichos" | "ferramentas" | "servicos" | "cliente";

export async function getPlatformConfig(): Promise<PlatformConfigData> {
  try {
    const config = await prisma.platformConfig.upsert({
      where: { id: PLATFORM_CONFIG_ID },
      update: {},
      create: { id: PLATFORM_CONFIG_ID },
    });

    return {
      diasTrial: config.diasTrial,
      taxaSaque: Number(config.taxaSaque),
      valorMinimoSaque: Number(config.valorMinimoSaque),
      descontoMaximoCupom: Number(config.descontoMaximoCupom),
      modoManutencao: config.modoManutencao,
      cadastrosAbertos: config.cadastrosAbertos,
      cadastrosAbertosNichos: config.cadastrosAbertosNichos,
      cadastrosAbertosFerramentas: config.cadastrosAbertosFerramentas,
      cadastrosAbertosServicos: config.cadastrosAbertosServicos,
      nichosDisponiveis: config.nichosDisponiveis,
      fundadorEncerrado: config.fundadorEncerrado,
    };
  } catch {
    return { ...PLATFORM_CONFIG_DEFAULTS };
  }
}

export function nichoAceitaCadastro(
  config: PlatformConfigData,
  nicho: string,
): nicho is NichoValue {
  if (!(NICHO_VALUES as readonly string[]).includes(nicho)) return false;
  return isNichoSelecionavelNoCadastro(
    nicho as NichoValue,
    config.nichosDisponiveis,
  );
}

/** Cadastro permitido: abertos e fora de manutenção. */
export function cadastroPermitido(
  config: PlatformConfigData,
  tipo: TipoCadastroPublico = "nichos",
): {
  permitido: boolean;
  motivo: "ok" | "fechado" | "manutencao";
  mensagem: string | null;
} {
  if (config.modoManutencao) {
    return {
      permitido: false,
      motivo: "manutencao",
      mensagem:
        "Estamos em manutenção. Novos cadastros voltam em breve.",
    };
  }

  const aberto =
    tipo === "nichos"
      ? config.cadastrosAbertosNichos
      : tipo === "ferramentas"
        ? config.cadastrosAbertosFerramentas
        : tipo === "servicos"
          ? config.cadastrosAbertosServicos
          : config.cadastrosAbertosFerramentas ||
            config.cadastrosAbertosServicos;

  if (!aberto) {
    return {
      permitido: false,
      motivo: "fechado",
      mensagem: "Cadastros temporariamente fechados.",
    };
  }
  return { permitido: true, motivo: "ok", mensagem: null };
}
