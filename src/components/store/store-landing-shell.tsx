"use client";

import { AgendamentoWizard } from "@/components/store/agendamento-wizard";
import { AvaliacoesDrawer } from "@/components/store/avaliacoes-drawer";
import { SiteBarraAgendar } from "@/components/store/site-barra-agendar";
import { CtaFlutuante } from "@/components/store/cta-flutuante";
import { GaleriaLightbox } from "@/components/store/galeria-lightbox";
import { ProdutoDrawer } from "@/components/store/produto-drawer";
import { ProfissionalDrawer } from "@/components/store/profissional-drawer";
import {
  StoreInteractivityProvider,
  useStoreInteractivityOptional,
  type FaqPublico,
} from "@/components/store/store-interactivity";
import { StoreWhatsappButton } from "@/components/store/whatsapp-button";
import type {
  AvaliacaoPublica,
  ProdutoPublico,
  ProfissionalPublico,
  ServicoPublico,
} from "@/components/tenant-public/types";
import { useEffect, useRef, type ReactNode } from "react";

type StoreLandingShellProps = {
  slug: string;
  unidadeId?: string | null;
  nicho?: string | null;
  subSegmento?: string | null;
  nomeNegocio: string;
  telefone?: string | null;
  mostrarWhatsapp?: boolean;
  servicos: ServicoPublico[];
  profissionais: ProfissionalPublico[];
  produtos: ProdutoPublico[];
  avaliacoes: AvaliacaoPublica[];
  faqs?: FaqPublico[];
  galeria?: string[];
  /** Tema com barra de agendar própria: sem CTA nem WhatsApp flutuantes. */
  semBotoesFlutuantes?: boolean;
  /** Tema que monta o próprio agendamento (mesmas APIs, outro visual). */
  agendamentoProprio?: boolean;
  /** false: agendar vai pro WhatsApp (falta serviço com preço ou horário). */
  agendaAberta?: boolean;
  whatsappAgendamento?: string | null;
  /** /agendar: a página já chega com a agenda aberta, em qualquer modelo de site. */
  abrirAgendamento?: boolean;
  /** "Aberto · fecha às 19h" do horário de funcionamento (barra do celular). */
  statusFuncionamento?: string | null;
  children: ReactNode;
};

function AbreAgendamento() {
  const store = useStoreInteractivityOptional();
  const abriu = useRef(false);
  useEffect(() => {
    if (!store || abriu.current) return;
    abriu.current = true;
    store.openAgendamento();
  }, [store]);
  return null;
}

/** Shell interativo para os 6 temas novos (wizard, drawers, CTA, WhatsApp). */
export function StoreLandingShell({
  slug,
  unidadeId,
  nicho,
  subSegmento,
  nomeNegocio,
  telefone,
  mostrarWhatsapp = true,
  servicos,
  profissionais,
  produtos,
  avaliacoes,
  faqs = [],
  galeria = [],
  semBotoesFlutuantes = false,
  agendamentoProprio = false,
  agendaAberta = true,
  whatsappAgendamento = null,
  abrirAgendamento = false,
  statusFuncionamento = null,
  children,
}: StoreLandingShellProps) {
  return (
    <StoreInteractivityProvider
      slug={slug}
      unidadeId={unidadeId}
      nicho={nicho}
      subSegmento={subSegmento}
      nomeNegocio={nomeNegocio}
      telefone={telefone}
      servicos={servicos}
      profissionais={profissionais}
      produtos={produtos}
      avaliacoes={avaliacoes}
      faqs={faqs}
      galeria={galeria}
      agendaAberta={agendaAberta}
      whatsappAgendamento={whatsappAgendamento}
    >
      <div data-store-interactive="true">{children}</div>
      {abrirAgendamento ? <AbreAgendamento /> : null}
      {agendamentoProprio ? null : <AgendamentoWizard />}
      <ProfissionalDrawer />
      <ProdutoDrawer />
      <AvaliacoesDrawer />
      <GaleriaLightbox />
      {/* Computador: botões flutuantes do tema. Celular: a barra da base. */}
      <div className="max-md:hidden">
        {semBotoesFlutuantes ? null : <CtaFlutuante />}
        {mostrarWhatsapp && telefone && !semBotoesFlutuantes ? <StoreWhatsappButton /> : null}
      </div>
      <SiteBarraAgendar statusFuncionamento={statusFuncionamento} />
    </StoreInteractivityProvider>
  );
}
