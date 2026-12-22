import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { reativarAcessoAfiliado } from "@/actions/afiliados/painel";
import { AfiliadoAtivarContaForm } from "@/components/afiliados/afiliado-ativar-conta-form";
import { BarraAfiliado } from "@/components/afiliados/painel/barra";
import { ReativarPainelCard } from "@/components/conta/reativar-painel-card";
import type { DashboardNavEntry } from "@/components/dashboard/dashboard-sidebar";
import { PainelShellLayout } from "@/components/layout/painel-shell-layout";
import { TourConta } from "@/components/layout/tour-conta";
import { temaPainel } from "@/lib/tema-painel";
import { afiliadoDaSessao, nivelInfo, niveisComissao } from "@/lib/afiliados/painel";
import { auth } from "@/lib/auth";
import { outroPainelDoAfiliado } from "@/lib/painel-da-pessoa";
import { prisma } from "@/lib/prisma";
import { getSiteBrandLogos } from "@/lib/site-config";
import { tourContaPendente } from "@/lib/tours-conta-server";

import "./estilo/base.css";
import "./estilo/conta.css";
import "./estilo/paineis.css";
import "./afiliados.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Poeira Tecnologia — Afiliados", robots: { index: false, follow: false } };

const NAV_ATIVACAO: DashboardNavEntry[] = [{ kind: "link", href: "/afiliados/painel", label: "Dashboard", icone: "⚡" }];

/**
 * Painel do afiliado no padrão visual da Central: mesma casca (.central .cx),
 * grade, tipografia, fundo ilustrado e tema (User.temaPanel). Cada seção é uma
 * rota; os dados vêm do servidor (lib/afiliados/painel).
 */
export default async function LayoutAfiliado({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const dados = await afiliadoDaSessao();

  if (!dados) {
    if (session.user.role === "AFILIADO") {
      return <PerfilIncompleto mensagem="Não encontramos seu cadastro de afiliado vinculado a esta conta. Fale com o suporte para regularizar o acesso." />;
    }
    const [logos, tour] = await Promise.all([
      getSiteBrandLogos(),
      tourContaPendente(session.user.id, "conta-afiliados", { ativo: false }),
    ]);
    return (
      <PainelShellLayout
        tour={tour ? <TourConta chave={tour.chave} passos={tour.passos} /> : null}
        logos={logos}
        navEntries={NAV_ATIVACAO}
        nome={session.user.name ?? ""}
        email={session.user.email ?? ""}
        fotoPerfil={null}
        contaHref="/dashboard?aba=configuracoes"
      >
        <div className="mx-auto max-w-md" data-tour="ativar-painel">
          <div className="mb-8 text-center">
            <h1 className="font-display text-2xl font-bold text-foreground">Quer ganhar comissões indicando a Poeira Tecnologia?</h1>
            <p className="mt-3 text-base text-muted">
              Indique a Poeira Tecnologia e ganhe comissão recorrente enquanto seus clientes permanecerem ativos.
            </p>
          </div>
          <AfiliadoAtivarContaForm nome={session.user.name ?? "você"} />
        </div>
      </PainelShellLayout>
    );
  }

  const { afiliado } = dados;
  if (afiliado.painelOculto) {
    return <ReativarPainelCard painelLabel="Afiliados" onReativar={reativarAcessoAfiliado} />;
  }

  const [tema, logos, niveis, tour, outroPainel, eu] = await Promise.all([
    temaPainel(),
    getSiteBrandLogos(),
    niveisComissao(),
    tourContaPendente(session.user.id, "conta-afiliados", { ativo: true }),
    outroPainelDoAfiliado({ accountId: session.user.accountId }),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { nome: true, sobrenome: true, fotoPerfil: true } }),
  ]);
  const nivel = nivelInfo(niveis, afiliado.nivel, afiliado.totalClientesAtivos);
  const nome = [eu?.nome, eu?.sobrenome].filter(Boolean).join(" ") || afiliado.nome;

  return (
    <div className="central cx af" data-tema={tema}>
      <BarraAfiliado
        logo={logos.logoTextoPreto}
        logoEscuro={logos.logoTextoBranco}
        tema={tema}
        nome={afiliado.nome}
        detalhe={nivel.atual ? `Nível ${nivel.atual.nome} · ${formatarPct(nivel.atual.percentual)}` : "Afiliado Poeira Tecnologia"}
        usuario={{ nome, email: afiliado.email, foto: eu?.fotoPerfil ?? null }}
        outroPainel={outroPainel}
      />
      <main className="cx-principal">
        <div className="cx-fundo" aria-hidden="true" />
        <div className="cx-conteudo">{children}</div>
      </main>
      {tour ? <TourConta chave={tour.chave} passos={tour.passos} /> : null}
    </div>
  );
}

function formatarPct(n: number) {
  return `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

function PerfilIncompleto({ mensagem }: { mensagem: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md rounded-2xl bg-surface p-8 text-center shadow-card">
        <p className="text-lg font-semibold text-foreground">Seu login funcionou, mas seu perfil de afiliado está incompleto</p>
        <p className="mt-3 text-[15px] text-muted">{mensagem}</p>
      </div>
    </main>
  );
}
