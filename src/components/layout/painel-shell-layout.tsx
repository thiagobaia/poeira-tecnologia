"use client";

import { DashboardAccountMenu } from "@/components/dashboard/dashboard-account-menu";
import {
  DashboardMobileMenuButton,
  DashboardSidebar,
  type DashboardNavEntry,
} from "@/components/dashboard/dashboard-sidebar";
import { PainelThemeToggle } from "@/components/layout/painel-theme-toggle";
import type { SiteBrandLogos } from "@/lib/site-config";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

type PainelShellLayoutProps = {
  logos: SiteBrandLogos;
  navEntries: DashboardNavEntry[];
  nome: string;
  email: string;
  fotoPerfil: string | null;
  /** Rota para onde "Minha conta" / "Configurações" do menu do usuário levam. */
  contaHref: string;
  /** Passo a passo de primeira vez do painel (TourConta). */
  tour?: ReactNode;
  children: ReactNode;
};

/**
 * Chrome (sidebar + header + borda dourada) compartilhado por todos os
 * painéis que não são o dashboard de nicho (Ferramentas, Serviços,
 * Afiliados). Réplica exata da estrutura de /dashboard — ver FIX-05.
 */
export function PainelShellLayout({
  logos,
  navEntries,
  nome,
  email,
  fotoPerfil,
  contaHref,
  tour,
  children,
}: PainelShellLayoutProps) {
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <div className="h-[3px] w-full shrink-0 bg-[var(--accent-avaliacoes)]" aria-hidden />

      <div className="flex min-h-0 flex-1">
        <DashboardSidebar
          logos={logos}
          entries={navEntries}
          abaAtiva=""
          mobileOpen={mobileNavOpen}
          onMobileOpenChange={setMobileNavOpen}
          onSelectAba={() => {}}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-[55] flex h-14 items-center gap-3 bg-background/90 px-4 backdrop-blur-sm sm:px-6 lg:h-12">
            <DashboardMobileMenuButton
              open={mobileNavOpen}
              onOpenChange={setMobileNavOpen}
            />
            <div className="flex-1" />
            <div className="flex items-center gap-1 sm:gap-2">
              <PainelThemeToggle />
              <DashboardAccountMenu
                nome={nome}
                email={email}
                fotoPerfil={fotoPerfil}
                onMinhaConta={() => router.push(contaHref)}
                onConfiguracoes={() => router.push(contaHref)}
              />
            </div>
          </header>

          <main className="container-tenant w-full flex-1 py-8 sm:py-10">{children}</main>
        </div>
      </div>
      {tour}
    </div>
  );
}
