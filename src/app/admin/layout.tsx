import { AvisoSuporteEquipe } from "@/components/atendimento/aviso-suporte-equipe";
import { AdminAbas } from "@/components/layout/admin-abas";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { AdminTopHeader } from "@/components/layout/admin-top-header";
import { PanelThemeApplier } from "@/components/tenant/panel-theme-applier";
import { carregarNotificacoesAdmin } from "@/lib/admin-notificacoes";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { resolveTemaPanel } from "@/lib/panel-theme";
import { prisma } from "@/lib/prisma";
import { conversasEsperandoEquipe } from "@/lib/suporte-chamados";
import { recursosLigados } from "@/lib/recursos";
import type { ReactNode } from "react";

import "./admin-pulso.css";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireSuperAdmin();

  const [saquesPendentes, chamadosAbertos, user, notificacoes, recursos, whatsEsperando] = await Promise.all([
    prisma.saque.count({ where: { status: "SOLICITADO" } }),
    conversasEsperandoEquipe(),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { temaPanel: true, temaEscuro: true },
    }),
    carregarNotificacoesAdmin(session.user.id ?? ""),
    recursosLigados(),
    prisma.conversaPlataforma.count({ where: { status: "ABERTA", naoLidas: { gt: 0 } } }),
  ]);

  const temaPanel = resolveTemaPanel(user?.temaPanel, user?.temaEscuro);

  return (
    <div
      className="admin-panel-root admin-pulso flex h-screen overflow-hidden bg-background"
      data-theme={temaPanel}
    >
      <PanelThemeApplier temaPanel={temaPanel} />
      <AvisoSuporteEquipe href="/admin/chamados" />
      <AdminSidebar saquesPendentes={saquesPendentes} chamadosAbertos={chamadosAbertos} recursos={recursos} whatsEsperando={whatsEsperando} />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="admin-pulso-topo">
        <AdminTopHeader
          userNome={session.user.name ?? "Admin"}
          userEmail={session.user.email ?? ""}
          notificacoes={notificacoes}
          temaPanel={temaPanel}
          abas={<AdminAbas recursos={recursos} avisos={{ whats: whatsEsperando, chamados: chamadosAbertos, saques: saquesPendentes }} />}
        />
        </div>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-4 pb-12 pt-2 sm:px-6 lg:pl-5 lg:pr-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
