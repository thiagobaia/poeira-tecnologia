import { StaffSidebar } from "@/components/layout/staff-sidebar";
import { StaffTopHeader } from "@/components/layout/staff-top-header";
import { PanelThemeApplier } from "@/components/tenant/panel-theme-applier";
import { auth } from "@/lib/auth";
import { getCargoConfiguracoesPath, getCargoHomePath } from "@/lib/cargo-nav";
import { parsePreferenciasComercial } from "@/lib/comercial-preferencias";
import { resolveTemaPanel } from "@/lib/panel-theme";
import { prisma } from "@/lib/prisma";
import type { CargoPlataforma } from "@/generated/prisma/client";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

type StaffPanelShellProps = {
  cargoPermitido: CargoPlataforma;
  children: ReactNode;
  /** Contagem para badge no 1º item da nav (só Suporte usa hoje). */
  badgePrimeiroItem?: number;
};

/**
 * Shell compartilhado dos painéis por cargo.
 * Bloqueia acesso cruzado: Comercial não entra em /financeiro, etc.
 * SUPER_ADMIN pode entrar em qualquer painel (supervisão).
 *
 * Layout: sidebar à esquerda + header sticky no topo direito (padrão idêntico
 * ao painel do cliente): theme toggle · sino · avatar + menu.
 */
export async function StaffPanelShell({
  cargoPermitido,
  children,
  badgePrimeiroItem = 0,
}: StaffPanelShellProps) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const perfilHref = getCargoConfiguracoesPath(cargoPermitido);

  if (session.user.role === "SUPER_ADMIN") {
    const [user, profissional] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          nome: true,
          sobrenome: true,
          email: true,
          fotoPerfil: true,
          temaPanel: true,
          temaEscuro: true,
        },
      }),
      prisma.profissionalPlataforma.findFirst({
        where: { userId: session.user.id, ativo: true },
        select: { preferencias: true },
      }),
    ]);
    const nome =
      [user?.nome, user?.sobrenome].filter(Boolean).join(" ").trim() ||
      session.user.name ||
      "Admin";
    const temaPanel = resolveTemaPanel(user?.temaPanel, user?.temaEscuro);
    const preferencias = parsePreferenciasComercial(
      profissional?.preferencias,
    );

    return (
      <div
        className="staff-panel-root flex h-screen overflow-hidden bg-background"
        data-theme={temaPanel}
        data-panel-density={preferencias.densidade}
        data-density={preferencias.densidade}
      >
        <PanelThemeApplier
          temaPanel={temaPanel}
          densidade={preferencias.densidade}
        />
        <StaffSidebar
          cargo={cargoPermitido}
          badgePrimeiroItem={badgePrimeiroItem}
        />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <StaffTopHeader
            userNome={nome}
            userEmail={user?.email ?? session.user.email ?? ""}
            fotoPerfil={user?.fotoPerfil ?? null}
            perfilHref={perfilHref}
            temaPanel={temaPanel}
          />
          <main className="flex-1 overflow-y-auto">
            <div className="container-page max-w-6xl">{children}</div>
          </main>
        </div>
      </div>
    );
  }

  if (session.user.role !== "ATENDENTE") {
    redirect("/dashboard");
  }

  const [profissional, user] = await Promise.all([
    prisma.profissionalPlataforma.findFirst({
      where: { userId: session.user.id, ativo: true },
      select: { id: true, nome: true, cargo: true, preferencias: true },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        nome: true,
        sobrenome: true,
        email: true,
        fotoPerfil: true,
        temaPanel: true,
        temaEscuro: true,
      },
    }),
  ]);

  if (!profissional) {
    redirect("/login");
  }

  if (profissional.cargo !== cargoPermitido) {
    redirect(getCargoHomePath(profissional.cargo));
  }

  const [notificacoes, naoLidas] = await Promise.all([
    prisma.notificacaoProfissional.findMany({
      where: { profissionalId: profissional.id },
      orderBy: { criadoEm: "desc" },
      take: 15,
      select: {
        id: true,
        titulo: true,
        mensagem: true,
        lida: true,
        criadoEm: true,
      },
    }),
    prisma.notificacaoProfissional.count({
      where: { profissionalId: profissional.id, lida: false },
    }),
  ]);

  const nomeCompleto =
    [user?.nome, user?.sobrenome].filter(Boolean).join(" ").trim() ||
    profissional.nome;
  const temaPanel = resolveTemaPanel(user?.temaPanel, user?.temaEscuro);
  const preferencias = parsePreferenciasComercial(profissional.preferencias);

  return (
    <div
      className="staff-panel-root flex h-screen overflow-hidden bg-background"
      data-theme={temaPanel}
      data-panel-density={preferencias.densidade}
      data-density={preferencias.densidade}
    >
      <PanelThemeApplier
        temaPanel={temaPanel}
        densidade={preferencias.densidade}
      />
      <StaffSidebar
        cargo={profissional.cargo}
        badgePrimeiroItem={badgePrimeiroItem}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <StaffTopHeader
          userNome={nomeCompleto}
          userEmail={user?.email ?? session.user.email ?? ""}
          fotoPerfil={user?.fotoPerfil ?? null}
          perfilHref={perfilHref}
          temaPanel={temaPanel}
          notificacoes={notificacoes}
          naoLidas={naoLidas}
        />
        <main className="flex-1 overflow-y-auto">
          <div className="container-page max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
