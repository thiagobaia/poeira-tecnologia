import { ativarPainelServicos, reativarAcessoServicos } from "@/actions/conta/painel";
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
import { Briefcase } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Serviços" };

const NAV_ENTRIES: DashboardNavEntry[] = [
  { kind: "link", href: "/conta/servicos", label: "Dashboard", icone: "⚡" },
  { kind: "link", href: "/conta/servicos/como-funciona", label: "Como funciona", icone: "🎓" },
  { kind: "link", href: "/conta/servicos/contratos", label: "Meus Contratos", icone: "📋", tour: "nav-meus-contratos" },
  { kind: "link", href: "/conta/servicos/suporte", label: "Suporte", icone: "💬" },
  { kind: "link", href: "/conta/servicos/configuracoes", label: "Configurações", icone: "⚙️" },
];

export default async function ServicosLayout({ children }: { children: ReactNode }) {
  const session = await requireClientAdmin("/conta/servicos");
  const accountId = session.user.accountId;

  const [account, dbUser, logos] = await Promise.all([
    accountId
      ? prisma.account.findUnique({
          where: { id: accountId },
          select: { servicosPainelOculto: true, servicosPainelAtivadoEm: true },
        })
      : Promise.resolve(null),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { nome: true, sobrenome: true, email: true, fotoPerfil: true },
    }),
    getSiteBrandLogos(),
  ]);

  // Só bloqueia se o próprio usuário encerrou o acesso — nunca por falta de
  // contratos (ver FIX-05 PARTE 6: painel vazio é normal, não cadeado).
  // Em vez de redirecionar, oferece a reativação na própria página.
  if (account?.servicosPainelOculto) {
    return <ReativarPainelCard painelLabel="Serviços" onReativar={reativarAcessoServicos} />;
  }

  const ativo = Boolean(account?.servicosPainelAtivadoEm);
  const tour = await tourContaPendente(session.user.id, "conta-servicos", { ativo });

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
      contaHref="/conta/servicos/configuracoes"
      tour={tour ? <TourConta chave={tour.chave} passos={tour.passos} /> : null}
    >
      {ativo ? (
        children
      ) : (
        <AtivarPainelCard
          icone={<Briefcase className="h-6 w-6" aria-hidden />}
          titulo="Ative o painel de Serviços"
          descricao="Serviços feitos pela equipe Poeira Tecnologia pro seu negócio — você contrata e acompanha tudo por aqui."
          beneficios={[
            "Contrate serviços com preço fechado",
            "Acompanhe cada etapa até a entrega",
            "Converse com a equipe pelo painel",
          ]}
          cta="Ativar painel de Serviços"
          onAtivar={ativarPainelServicos}
        />
      )}
    </PainelShellLayout>
  );
}
