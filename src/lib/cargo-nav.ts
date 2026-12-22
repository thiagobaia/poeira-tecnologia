import type { CargoPlataforma } from "@/generated/prisma/client";

export type CargoNavItem = {
  href: string;
  label: string;
  icone: string;
  exact: boolean;
};

export const CARGO_LABELS: Record<CargoPlataforma, string> = {
  SUPORTE: "Suporte",
  FINANCEIRO: "Financeiro",
  MARKETING: "Marketing",
  COMERCIAL: "Comercial",
  TECNICO: "Técnico",
  ADMIN: "Admin",
};

/** Home pós-login por cargo. Sem fallback para Suporte. */
export function getCargoHomePath(cargo: CargoPlataforma): string {
  switch (cargo) {
    case "SUPORTE":
      return "/atendimento";
    case "FINANCEIRO":
      return "/financeiro";
    case "MARKETING":
      return "/marketing";
    case "COMERCIAL":
      return "/comercial";
    case "TECNICO":
      return "/tecnico";
    case "ADMIN":
      return "/gestao";
    default: {
      const _exhaustive: never = cargo;
      throw new Error(`Cargo sem home: ${_exhaustive}`);
    }
  }
}

/** Rota de "Meu perfil" / "Configurações" por cargo (usada pelo header). */
export function getCargoConfiguracoesPath(cargo: CargoPlataforma): string {
  switch (cargo) {
    case "SUPORTE":
      return "/atendimento";
    case "FINANCEIRO":
      return "/financeiro";
    case "MARKETING":
      return "/marketing";
    case "COMERCIAL":
      return "/comercial/configuracoes";
    case "TECNICO":
      return "/tecnico";
    case "ADMIN":
      return "/gestao/configuracoes";
    default: {
      const _exhaustive: never = cargo;
      throw new Error(`Cargo sem configurações: ${_exhaustive}`);
    }
  }
}

/**
 * Nav lateral por cargo — mapa exaustivo.
 * NUNCA cair em ícones/itens do Suporte para outro cargo.
 */
export function getNavPorCargo(cargo: CargoPlataforma): CargoNavItem[] {
  switch (cargo) {
    case "SUPORTE":
      return [
        {
          href: "/atendimento",
          label: "Suporte",
          icone: "💬",
          exact: true,
        },
        {
          href: "/atendimento/whatsapp",
          label: "WhatsApp",
          icone: "📱",
          exact: false,
        },
        {
          href: "/atendimento/resolvidos",
          label: "Resolvidos",
          icone: "✅",
          exact: false,
        },
      ];
    case "FINANCEIRO":
      return [
        {
          href: "/financeiro",
          label: "Visão geral",
          icone: "💰",
          exact: true,
        },
        {
          href: "/financeiro/whatsapp",
          label: "WhatsApp",
          icone: "📱",
          exact: false,
        },
        {
          href: "/financeiro/assinaturas",
          label: "Assinaturas",
          icone: "📑",
          exact: false,
        },
        {
          href: "/financeiro/relatorios",
          label: "Relatórios",
          icone: "📉",
          exact: false,
        },
      ];
    case "MARKETING":
      return [
        {
          href: "/marketing",
          label: "Visão geral",
          icone: "📣",
          exact: true,
        },
        {
          href: "/marketing/whatsapp",
          label: "WhatsApp",
          icone: "📱",
          exact: false,
        },
        {
          href: "/marketing/conteudo",
          label: "Conteúdo",
          icone: "✍️",
          exact: false,
        },
        {
          href: "/marketing/site",
          label: "Site",
          icone: "🌐",
          exact: false,
        },
      ];
    case "COMERCIAL":
      return [
        {
          href: "/comercial",
          label: "Dashboard",
          icone: "🎯",
          exact: true,
        },
        {
          href: "/comercial/whatsapp",
          label: "WhatsApp",
          icone: "📱",
          exact: false,
        },
        {
          href: "/comercial/campanhas",
          label: "Campanhas",
          icone: "🏷️",
          exact: false,
        },
        {
          href: "/comercial/relatorios",
          label: "Relatórios",
          icone: "📊",
          exact: false,
        },
        {
          href: "/comercial/suporte",
          label: "Suporte",
          icone: "💬",
          exact: false,
        },
        {
          href: "/comercial/configuracoes",
          label: "Configurações",
          icone: "⚙️",
          exact: false,
        },
      ];
    case "TECNICO":
      return [
        {
          href: "/tecnico",
          label: "Visão geral",
          icone: "🔧",
          exact: true,
        },
        {
          href: "/tecnico/whatsapp",
          label: "WhatsApp",
          icone: "📱",
          exact: false,
        },
        {
          href: "/tecnico/operacoes",
          label: "Operações",
          icone: "⚡",
          exact: false,
        },
        {
          href: "/tecnico/saude",
          label: "Saúde do sistema",
          icone: "🩺",
          exact: false,
        },
      ];
    case "ADMIN":
      return [
        {
          href: "/gestao",
          label: "Visão geral",
          icone: "🏢",
          exact: true,
        },
        {
          href: "/gestao/whatsapp",
          label: "WhatsApp",
          icone: "📱",
          exact: false,
        },
        {
          href: "/gestao/equipe",
          label: "Equipe",
          icone: "👥",
          exact: false,
        },
        {
          href: "/gestao/configuracoes",
          label: "Configurações",
          icone: "⚙️",
          exact: false,
        },
      ];
    default: {
      const _exhaustive: never = cargo;
      throw new Error(`Cargo sem nav: ${_exhaustive}`);
    }
  }
}

export function cargoPodeAcessarRota(
  cargo: CargoPlataforma,
  pathname: string,
): boolean {
  const home = getCargoHomePath(cargo);
  if (pathname === home || pathname.startsWith(`${home}/`)) {
    return true;
  }
  // SUPORTE também cobre subrotas de atendimento já existentes
  if (cargo === "SUPORTE" && pathname.startsWith("/atendimento")) {
    return true;
  }
  return false;
}
