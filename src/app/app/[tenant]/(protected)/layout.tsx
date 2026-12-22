import { requireTenantUser } from "@/lib/auth-guards";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { contadoresDoMenu } from "@/lib/contadores-menu";
import { TenantHeader } from "@/components/layout/tenant-header";
import { TenantSidebar } from "@/components/layout/tenant-sidebar";
import { FaixaConfiguramos } from "@/components/dashboard/faixa-configuramos";
import { BannerFundador } from "@/components/tenant/banner-fundador";
import { FaixaTrial } from "@/components/tenant/faixa-trial";
import { FaixaAcessoAdmin } from "@/components/tenant/faixa-acesso-admin";
import { LimparAcessoAdmin } from "@/components/tenant/limpar-acesso-admin";
import { ACESSO_ADMIN_COOKIE } from "@/lib/acesso-admin";
import { obterAtivacao } from "@/lib/admin/ativacao-conta";
import { ETAPAS_SEM_CONFIGURACAO } from "@/lib/admin/ativacao-etapas";
import { EscolherSubsegmento } from "@/components/tenant/escolher-subsegmento";
import { PanelThemeApplier } from "@/components/tenant/panel-theme-applier";
import { SuporteAviso } from "@/components/tenant/suporte/suporte-aviso";
import { TenantChat } from "@/components/tenant/tenant-chat";
import { resolveTemaPanel } from "@/lib/panel-theme";
import { modulosEfetivos } from "@/lib/modulos-unidade";
import { prisma } from "@/lib/prisma";
import { resolveTenantAccount } from "@/lib/tenant-auth";
import { resolveDisplayUnidade, resolveQueryScope } from "@/lib/unidade-scope";
import { formatUserDisplayName } from "@/lib/user-display";
import { ofertaFundadorValida } from "@/lib/plano-fundador";
import { normalizeUploadPublicUrl } from "@/lib/uploads";
import {
  estadoContaCanonico,
} from "@/lib/estado-conta-canonico";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { resolveTenantHref } from "@/lib/tenant-href";
import { buildTenantOrigin } from "@/lib/tenant";
import { ChegadaContatoFrio } from "@/components/tenant/chegada-contato-frio";
import { PageShell } from "@/components/ui/page-shell";
import type { ReactNode } from "react";

import "./painel-novo.css";

/** data-nicho do painel: define a cor de destaque (globals.css). */
function nichoDoPainel(nicho?: string | null) {
  if (nicho === "PETSHOP") return "petshop";
  if (nicho === "ESTETICA") return "estetica";
  return "barbearia";
}

const DEZ_MIN_MS = 10 * 60 * 1000;
const QUATRO_DIAS_MS = 4 * 24 * 60 * 60 * 1000;

/** true se `desde` é nulo ou ficou mais de `ms` no passado. */
function passouDe(desde: Date | null, ms: number) {
  return !desde || Date.now() - desde.getTime() > ms;
}

/** true se `ate` existe e está a no máximo `ms` daqui. */
function faltaAte(ate: Date | null, ms: number) {
  return Boolean(ate) && ate!.getTime() - Date.now() <= ms;
}

type ProtectedTenantLayoutProps = {
  children: ReactNode;
  params: Promise<{ tenant: string }>;
};

export async function generateMetadata({
  params,
}: Pick<ProtectedTenantLayoutProps, "params">): Promise<Metadata> {
  const { tenant } = await params;
  const account = await resolveTenantAccount(tenant);
  const { nome } = await resolveDisplayUnidade(account.id, {
    nome: account.nome,
    nicho: account.nicho,
  });
  return { title: { default: nome, template: `${nome} — %s` } };
}

export default async function ProtectedTenantLayout({
  children,
  params,
}: ProtectedTenantLayoutProps) {
  const { tenant } = await params;
  const { account, session } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const subscriptionRows = await prisma.subscription.findMany({
    where: { accountId: account.id },
    include: { plan: true },
    orderBy: { criadaEm: "desc" },
    take: 20,
  });
  const estadoCanonico = estadoContaCanonico(
    { status: account.status, trialExpiraEm: account.trialExpiraEm },
    subscriptionRows,
  );

  const unidades = await prisma.unidade.findMany({
    where: { accountId: account.id, ativa: true },
    orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      nome: true,
      nicho: true,
      subSegmento: true,
      principal: true,
      cidade: true,
      modoOperacao: true,
      modulosAtivos: true,
      subdominio: { select: { slug: true } },
    },
  });

  const unidadesDoSubdominio = unidades.filter(
    (u) => u.subdominio?.slug === tenant,
  );

  // Todas as unidades da conta: as de outro endereço abrem já logadas (/trocar).
  const unidadesParaHeader = unidades.map((u) => ({
    id: u.id,
    nome: u.nome,
    nicho: u.nicho,
    principal: u.principal,
    cidade: u.cidade,
    subdominio: u.subdominio?.slug ?? null,
  }));

  const { unidadeId: unidadeIdAtiva } = await resolveQueryScope(account.id);
  const unidadeAtivaRaw =
    (unidadeIdAtiva
      ? unidadesDoSubdominio.find((u) => u.id === unidadeIdAtiva)
      : null) ??
    unidadesDoSubdominio.find((u) => u.principal) ??
    unidadesDoSubdominio[0] ??
    null;

  const unidadeAtiva = unidadeAtivaRaw
    ? {
        id: unidadeAtivaRaw.id,
        nome: unidadeAtivaRaw.nome,
        nicho: unidadeAtivaRaw.nicho,
        principal: unidadeAtivaRaw.principal,
        cidade: unidadeAtivaRaw.cidade,
        subdominio: unidadeAtivaRaw.subdominio?.slug ?? null,
      }
    : null;

  const contadores =
    unidadeAtivaRaw && unidadeAtiva
      ? await contadoresDoMenu(account.id, unidadeAtiva.id, modulosEfetivos(unidadeAtivaRaw))
      : {};

  const displayNome = unidadeAtiva?.nome ?? account.nome;

  const acessoAdmin = session.user.acessoAdmin ?? null;
  // Cookie de "acessar como cliente" presente mas sem valer pra esta sessão.
  const cookieAcessoSobrando =
    !acessoAdmin && Boolean((await cookies()).get(ACESSO_ADMIN_COOKIE)?.value);

  const usuario = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      ultimoAcessoEm: true,
      temaPanel: true,
      temaEscuro: true,
      fotoPerfil: true,
      nome: true,
      sobrenome: true,
      email: true,
      mustChangePassword: true,
    },
  });

  // Senha temporária (contato frio): troca antes de qualquer tela do painel.
  if (usuario?.mustChangePassword && !acessoAdmin) {
    redirect(resolveTenantHref(basePath, "/definir-senha"));
  }

  const userNome = formatUserDisplayName({
    nome: usuario?.nome,
    sobrenome: usuario?.sobrenome,
    email: usuario?.email ?? session.user.email,
  });

  const temaPanel = resolveTemaPanel(usuario?.temaPanel, usuario?.temaEscuro);

  // Último acesso (visão de ativação no admin): no máximo 1 escrita a cada 10 min.
  if (!acessoAdmin && usuario && passouDe(usuario.ultimoAcessoEm, DEZ_MIN_MS)) {
    await prisma.user
      .update({ where: { id: session.user.id }, data: { ultimoAcessoEm: new Date() } })
      .catch(() => undefined);
  }

  // "A gente configura pra você": só depois do onboarding guiado (10 min de
  // conta) e enquanto o básico não está configurado.
  const numeroWhatsapp = (process.env.NEXT_PUBLIC_WHATSAPP_PLATAFORMA ?? "").replace(/\D/g, "");
  let whatsappConfiguramos: string | null = null;
  if (
    numeroWhatsapp &&
    !acessoAdmin &&
    passouDe(account.createdAt, DEZ_MIN_MS)
  ) {
    const ativacao = await obterAtivacao(account.id);
    if (ativacao && ETAPAS_SEM_CONFIGURACAO.includes(ativacao.etapa)) {
      const texto = `Oi! Quero que vocês configurem minha conta na Poeira Tecnologia. Meu negócio: ${displayNome}`;
      whatsappConfiguramos = `https://wa.me/${numeroWhatsapp}?text=${encodeURIComponent(texto)}`;
    }
  }

  const planoNome = estadoCanonico.planoNome ?? "Nenhum plano ativo";

  // Chat (também o Suporte do menu): liberado no teste grátis e com plano.
  const chatBloqueado = !(
    estadoCanonico.estado === "TRIAL" ||
    estadoCanonico.estado === "PROVISORIO" ||
    estadoCanonico.estado === "ATIVO" ||
    estadoCanonico.estado === "CANCELADO_COM_ACESSO"
  );

  // Oferta Fundador: só nos últimos 4 dias do trial. Antes disso o painel é
  // pra o dono ver valor, não pra ouvir de preço.
  const mostrarFundador =
    ofertaFundadorValida(account) &&
    faltaAte(account.trialExpiraEm ?? account.fundadorExpiraEm, QUATRO_DIAS_MS) &&
    estadoCanonico.estado !== "ATIVO" &&
    estadoCanonico.estado !== "PROVISORIO";

  // Conta da home (pet shop/estética) nasce sem subsegmento: o dono escolhe
  // antes do painel, e a unidade ganha os mesmos padrões do cadastro normal.
  const unidadeSemSubsegmento =
    session.user.role === "CLIENT_ADMIN" &&
    unidadeAtivaRaw &&
    !unidadeAtivaRaw.subSegmento &&
    (unidadeAtivaRaw.nicho === "PETSHOP" || unidadeAtivaRaw.nicho === "ESTETICA")
      ? { ...unidadeAtivaRaw, nicho: unidadeAtivaRaw.nicho }
      : null;
  if (unidadeSemSubsegmento) {
    return (
      <div className="tenant-layout-root painel-novo bg-background" data-theme={temaPanel}>
        <PanelThemeApplier temaPanel={temaPanel} />
        <EscolherSubsegmento
          tenantSlug={tenant}
          unidadeId={unidadeSemSubsegmento.id}
          nicho={unidadeSemSubsegmento.nicho}
          nomeNegocio={displayNome}
        />
      </div>
    );
  }

  // Cor de destaque do painel por nicho (globals.css).
  const nichoAtributo = nichoDoPainel(unidadeAtiva?.nicho ?? account.nicho);

  return (
    <div
      className="tenant-layout-root painel-novo bg-background"
      data-theme={temaPanel}
      data-nicho={nichoAtributo}
    >
      <PanelThemeApplier temaPanel={temaPanel} nicho={nichoAtributo} />
      <TenantSidebar
        basePath={basePath}
        accountNome={displayNome}
        nicho={unidadeAtiva?.nicho}
        subSegmento={unidadeAtivaRaw?.subSegmento}
        modulosAtivos={unidadeAtivaRaw ? modulosEfetivos(unidadeAtivaRaw) : null}
        tenantSlug={tenant}
        unidades={unidadesParaHeader}
        unidadeAtiva={unidadeAtiva}
        contadores={contadores}
      />
      <main className="tenant-layout-main">
        {acessoAdmin ? (
          <FaixaAcessoAdmin nomeConta={displayNome} demo={account.isDemo} />
        ) : null}
        {cookieAcessoSobrando ? <LimparAcessoAdmin /> : null}
        <TenantHeader
          basePath={basePath}
          tenantSlug={tenant}
          temaPanel={temaPanel}
          userNome={userNome}
          userEmail={usuario?.email ?? session.user.email ?? ""}
          userImage={normalizeUploadPublicUrl(usuario?.fotoPerfil) ?? null}
          planoNome={planoNome}
          publicPageUrl={basePath}
          unidades={unidadesParaHeader}
          unidadeAtiva={unidadeAtiva}
          negocioNome={displayNome}
        />
        {estadoCanonico.estado === "TRIAL" && !acessoAdmin && !mostrarFundador ? (
          <FaixaTrial
            dias={estadoCanonico.diasRestantes ?? 0}
            assinarHref={resolveTenantHref(basePath, "/planos")}
          />
        ) : null}
        {mostrarFundador && account.fundadorExpiraEm ? (
          <BannerFundador
            basePath={basePath}
            expiraEm={account.fundadorExpiraEm}
            fundadorPlanoId={account.fundadorPlanoId}
          />
        ) : null}
        {whatsappConfiguramos ? (
          <FaixaConfiguramos tenantSlug={tenant} whatsappUrl={whatsappConfiguramos} />
        ) : null}
        <div className="tenant-layout-content">
          <PageShell>{children}</PageShell>
        </div>
        {account.convertidaEm && !acessoAdmin ? (
          <ChegadaContatoFrio
            siteUrl={buildTenantOrigin(tenant, headersList.get("host"))}
            trialAte={account.trialExpiraEm?.toISOString() ?? null}
            hrefServicos={resolveTenantHref(basePath, "/catalogo")}
            hrefHorarios={resolveTenantHref(basePath, "/configuracoes?tab=horario")}
          />
        ) : null}
      </main>
      <SuporteAviso href={resolveTenantHref(basePath, "/suporte")} />
      <TenantChat
        bloqueado={chatBloqueado}
        nomeNegocio={displayNome}
        nicho={account.nicho}
      />
    </div>
  );
}
