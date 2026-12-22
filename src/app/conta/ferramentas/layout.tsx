import { ativarPainelFerramentas, reativarAcessoFerramentas } from "@/actions/conta/painel";
import { AtivarPainelCard } from "@/components/conta/ativar-painel-card";
import { TourConta } from "@/components/layout/tour-conta";
import { tourContaPendente } from "@/lib/tours-conta-server";
import { ReativarPainelCard } from "@/components/conta/reativar-painel-card";
import { PainelShellLayout } from "@/components/layout/painel-shell-layout";
import type { DashboardNavEntry } from "@/components/dashboard/dashboard-sidebar";
import { requireClientAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getSiteBrandLogos } from "@/lib/site-config";
import { normalizeUploadPublicUrl } from "@/lib/uploads";
import { formatUserDisplayName } from "@/lib/user-display";
import { Wrench } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Ferramentas" };

const NAV_ENTRIES: DashboardNavEntry[] = [
  { kind: "link", href: "/conta/ferramentas", label: "Dashboard", icone: "⚡" },
  { kind: "link", href: "/conta/ferramentas/como-funciona", label: "Como funciona", icone: "🎓" },
  { kind: "link", href: "/conta/ferramentas/minhas", label: "Minhas Ferramentas", icone: "📦", tour: "nav-minhas-ferramentas" },
  { kind: "link", href: "/conta/ferramentas/suporte", label: "Suporte", icone: "💬" },
  { kind: "link", href: "/conta/ferramentas/configuracoes", label: "Configurações", icone: "⚙️" },
];

export default async function FerramentasLayout({ children }: { children: ReactNode }) {
  const session = await requireClientAdmin("/conta/ferramentas");
  const accountId = session.user.accountId;

  const [account, dbUser, logos] = await Promise.all([
    accountId
      ? prisma.account.findUnique({
          where: { id: accountId },
          select: { ferramentasPainelOculto: true, ferramentasPainelAtivadoEm: true },
        })
      : Promise.resolve(null),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { nome: true, sobrenome: true, email: true, fotoPerfil: true },
    }),
    getSiteBrandLogos(),
  ]);

  // Só bloqueia se o próprio usuário encerrou o acesso — nunca por falta de
  // compras (ver FIX-05 PARTE 6: painel vazio é normal, não cadeado).
  // Em vez de redirecionar, oferece a reativação na própria página.
  if (account?.ferramentasPainelOculto) {
    return <ReativarPainelCard painelLabel="Ferramentas" onReativar={reativarAcessoFerramentas} />;
  }

  const ativo = Boolean(account?.ferramentasPainelAtivadoEm);
  const tour = await tourContaPendente(session.user.id, "conta-ferramentas", { ativo });

  const nomeExibicao = formatUserDisplayName({
    nome: dbUser?.nome ?? "",
    sobrenome: dbUser?.sobrenome ?? null,
    email: dbUser?.email ?? session.user.email ?? "",
  });

  return (
    <PainelShellLayout
      logos={logos}
      navEntries={NAV_ENTRIES}
      nome={nomeExibicao || session.user.name || ""}
      email={dbUser?.email ?? session.user.email ?? ""}
      fotoPerfil={normalizeUploadPublicUrl(dbUser?.fotoPerfil) ?? null}
      contaHref="/conta/ferramentas/configuracoes"
      tour={tour ? <TourConta chave={tour.chave} passos={tour.passos} /> : null}
    >
      {ativo ? (
        children
      ) : (
        <AtivarPainelCard
          icone={<Wrench className="h-6 w-6" aria-hidden />}
          titulo="Ative o painel de Ferramentas"
          descricao="Ferramentas digitais prontas pro seu negócio, compradas uma vez e sempre atualizadas."
          beneficios={[
            "Download das ferramentas que você comprar",
            "Aviso e acesso a cada nova versão",
            "Suporte direto pra cada ferramenta",
          ]}
          cta="Ativar painel de Ferramentas"
          onAtivar={ativarPainelFerramentas}
        />
      )}
    </PainelShellLayout>
  );
}
