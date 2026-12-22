/**
 * Perfil do visitante nas páginas públicas (home, preços, afiliados, nav).
 * Usar no server (auth + estado) e passar props para Client Components.
 */

import type { CargoPlataforma, UserRole } from "@/generated/prisma/client";
import type { EstadoContaCanonico } from "@/lib/estado-conta-canonico";
import { CARGO_LABELS } from "@/lib/cargo-nav";
import { getPostLoginPath } from "@/lib/post-login-path";

export type PerfilVisitante =
  | "anonimo"
  | "cliente"
  | "afiliado"
  | "profissional"
  | "admin";

export type CtaPublico = {
  label: string;
  href: string;
};

export function perfilDeRole(role: UserRole | null | undefined): PerfilVisitante {
  if (!role) return "anonimo";
  if (role === "SUPER_ADMIN") return "admin";
  if (role === "AFILIADO") return "afiliado";
  if (role === "ATENDENTE") return "profissional";
  return "cliente";
}

export function painelHrefDeSessao(opts: {
  role: UserRole | null | undefined;
  cargo?: CargoPlataforma | null;
}): string {
  if (!opts.role) return "/cadastro";
  if (opts.role === "AFILIADO") return "/afiliados/painel";
  return getPostLoginPath(opts.role, opts.cargo);
}

/** CTA principal do hero da home (e CTAs equivalentes). */
export function ctaHomePrincipal(opts: {
  perfil: PerfilVisitante;
  estadoConta?: EstadoContaCanonico | null;
  diasTrial?: number;
  painelHref: string;
}): CtaPublico {
  const dias = opts.diasTrial ?? 7;

  switch (opts.perfil) {
    case "anonimo":
      return {
        label: `Começar grátis — ${dias} dias`,
        href: "/cadastro",
      };
    case "admin":
      return { label: "Ir para o admin", href: "/admin" };
    case "afiliado":
      return {
        label: "Ver meu painel de afiliado",
        href: "/afiliados/painel",
      };
    case "profissional":
      return { label: "Ir para o painel", href: opts.painelHref };
    case "cliente": {
      const estado = opts.estadoConta;
      if (estado === "TRIAL") {
        return { label: "Escolher meu plano", href: "/planos" };
      }
      if (
        estado === "CANCELADO" ||
        estado === "CANCELADO_COM_ACESSO" ||
        estado === "VENCIDO" ||
        estado === "NENHUM_PLANO"
      ) {
        return { label: "Reativar minha conta", href: "/planos" };
      }
      return { label: "Ir para o painel", href: "/dashboard" };
    }
    default: {
      const _exhaustive: never = opts.perfil;
      void _exhaustive;
      return { label: `Começar grátis — ${dias} dias`, href: "/cadastro" };
    }
  }
}

/** Rótulo amigável do cargo do profissional (nav / dropdown). */
export function rotuloPainelProfissional(cargo?: CargoPlataforma | null): string {
  if (!cargo) return "Painel";
  return `Painel ${CARGO_LABELS[cargo]}`;
}

/** Snapshot serializável da nav pública — resolvido no Server Component. */
export type NavAuthSnapshot =
  | { logado: false; perfil: "anonimo" }
  | {
      logado: true;
      perfil: Exclude<PerfilVisitante, "anonimo">;
      nome: string;
      email: string;
      cargo: CargoPlataforma | null;
      painelHref: string;
    };

export function navAuthDeSessao(user: {
  name?: string | null;
  email?: string | null;
  role?: UserRole | null;
  cargo?: CargoPlataforma | null;
} | null | undefined): NavAuthSnapshot {
  const perfil = perfilDeRole(user?.role);
  if (!user?.role || perfil === "anonimo") {
    return { logado: false, perfil: "anonimo" };
  }

  return {
    logado: true,
    perfil,
    nome: user.name?.trim() || user.email?.trim() || "",
    email: user.email?.trim() || "",
    cargo: user.cargo ?? null,
    painelHref: painelHrefDeSessao({ role: user.role, cargo: user.cargo }),
  };
}
