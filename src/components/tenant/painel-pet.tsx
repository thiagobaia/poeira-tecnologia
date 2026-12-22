"use client";

import { alternarModulo } from "@/actions/tenant/modulos";
import { HeroiDoDia } from "@/components/tenant/inicio/heroi-do-dia";
import {
  AvisosDoInicio,
  MovimentoCartao,
  SumidosCartao,
  type SumidosResumo,
} from "@/components/tenant/inicio/numeros-do-inicio";
import {
  CrescaCard,
} from "@/components/tenant/painel-dinheiro";
import { PainelTour } from "@/components/tenant/painel-tour";
import { KpiFaixa } from "@/components/ui/kpi-faixa";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import { MODULOS_PET, type Modulo, type ModuloId } from "@/lib/modulos-unidade";

/** O que muda entre pet shop e estética no mesmo painel. */
export type TextosPainelNicho = {
  semHorario: string;
  vazioHoje: string;
};

const TEXTOS_PET: TextosPainelNicho = {
  semHorario: "Pet chegou sem horário? Registrar atendimento",
  vazioHoje: "Nenhum pet na agenda de hoje.",
};
import type { PainelClima } from "@/lib/painel-clima";
import type { PainelPasso } from "@/lib/painel-onboarding-guiado";
import type { PainelPetData } from "@/lib/painel-pet";
import type { PainelTourPasso } from "@/lib/painel-tour";
import { resolveTenantHref } from "@/lib/tenant-href";
import { BotoesDoDia } from "@/components/tenant/painel-agenda-acoes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

/**
 * Dashboard do pet shop e da estética no mesmo layout da barbearia: card
 * principal com a saudação, os números e o dia; "Cresça" com os módulos
 * desligados; card lateral com os insights. Cada bloco só aparece com o
 * módulo dele ligado.
 */
export function PainelPet({
  basePath,
  tenantSlug,
  nome,
  clima,
  data,
  modulosAtivos,
  proximoPasso,
  tour,
  textoNegocio,
  configuracao,
  avisos,
  sumidos = null,
  lateral,
  catalogo = MODULOS_PET,
  textos = TEXTOS_PET,
  hotel = false,
  subSegmento = null,
}: {
  basePath: string;
  tenantSlug: string;
  nome: string;
  clima: PainelClima;
  data: PainelPetData;
  modulosAtivos: readonly ModuloId[];
  /** Primeiro passo pendente da configuração (horário, equipe, serviços...). */
  proximoPasso: PainelPasso | null;
  tour?: { unidadeId: string; passos: PainelTourPasso[] };
  /** "seu pet shop", "seu hotel"... */
  textoNegocio: string;
  /** Card "falta pouco" (configuração rápida), no lugar do passo a passo. */
  configuracao?: ReactNode;
  /** Pergunta que precisa de resposta hoje (conta variável vencida). */
  avisos?: ReactNode;
  sumidos?: SumidosResumo | null;
  /** Topo da coluna da direita (ex.: "Seu site está no ar"). */
  lateral?: ReactNode;
  /** Módulos do nicho (padrão: pet shop). */
  catalogo?: readonly Modulo[];
  textos?: TextosPainelNicho;
  /** Hotel/creche: "Novo agendamento" abre a reserva. */
  hotel?: boolean;
  /** Modelos de meta do subsegmento (banho, hotel, walker, estética). */
  subSegmento?: string | null;
}) {
  const nichoPainel = catalogo === MODULOS_PET ? "PETSHOP" : "ESTETICA";
  const router = useRouter();
  const [ativando, setAtivando] = useState<string | null>(null);
  const [, start] = useTransition();
  const ligado = (id: ModuloId) => modulosAtivos.includes(id);
  const desligados = catalogo.filter((m) => !ligado(m.id));
  const href = (subpath: string) => resolveTenantHref(basePath, subpath);
  const { dinheiro } = data;
  const comDinheiro = ligado("financeiro");
  // O topo e o cartão do mês já mostram estes dois.
  const kpis = data.kpis.filter(
    (k) => k.rotulo !== "Atendimentos hoje" && !(comDinheiro && k.rotulo === "Faturamento do mês"),
  );

  // Quem sumiu já tem o cartão "Chame de volta".
  const insights = data.insights.filter((i) => !(sumidos && i.id === "sumidas"));

  function ativar(m: Modulo) {
    setAtivando(m.id);
    start(async () => {
      const r = await alternarModulo(tenantSlug, m.id, true);
      setAtivando(null);
      if (!r.success) {
        toast.error(r.message);
        return;
      }
      toast.success(r.message);
      router.push(href(m.subpath));
    });
  }

  const acaoPrincipal = (
    <BotoesDoDia
      tenantSlug={tenantSlug}
      comAgenda={ligado("agenda") || hotel}
      comFila={ligado("atendimentos")}
      hotel={hotel}
    />
  );

  return (
    <main className="painel-page text-base">
      {tour ? (
        <PainelTour
          tenantSlug={tenantSlug}
          unidadeId={tour.unidadeId}
          passos={tour.passos}
        />
      ) : null}
      <div className="inicio-limpo space-y-4">
        <HeroiDoDia
          nicho={nichoPainel}
          tenantSlug={tenantSlug}
          nome={nome}
          clima={clima}
          acoes={acaoPrincipal}
          data={dinheiro}
          comDinheiro={comDinheiro}
          agendaHref={href("/agenda")}
          financeiroHref={href("/financeiro")}
          metasHref={href("/metas")}
          onCriarMeta={() => router.push(href("/metas/nova"))}
          semBanho={hotel || subSegmento === "DOG_WALKER"}
        />
        {avisos}
        {proximoPasso ? (
          <div
            data-tour="primeiros-passos"
            role="region"
            aria-label="Próximo passo da configuração"
            className="flex flex-col gap-3 rounded-[22px] border border-border bg-surface p-5 sm:flex-row sm:items-center sm:gap-4"
          >
            <div className="min-w-0 sm:flex-1">
              <p className="text-base font-semibold leading-snug text-foreground">{proximoPasso.titulo}</p>
              <p className="mt-0.5 text-sm text-aco">{proximoPasso.descricao}</p>
            </div>
            <Link
              href={proximoPasso.href}
              target={proximoPasso.externo ? "_blank" : undefined}
              rel={proximoPasso.externo ? "noopener noreferrer" : undefined}
              className="plataforma-btn-coral h-11 shrink-0 px-5 text-sm max-sm:w-full"
            >
              {proximoPasso.cta}
            </Link>
          </div>
        ) : null}

        <div className="grid gap-4 empty:hidden lg:grid-cols-12">
          {comDinheiro ? (
            <MovimentoCartao
              data={dinheiro}
              href={href("/financeiro")}
              nicho={nichoPainel}
              className={sumidos || kpis.length > 0 ? "lg:col-span-8" : "lg:col-span-12"}
            />
          ) : null}
          {sumidos || kpis.length > 0 ? (
            <div className={cn("flex min-w-0 flex-col gap-4", comDinheiro ? "lg:col-span-4" : "lg:col-span-12")}>
              {sumidos ? <SumidosCartao sumidos={sumidos} nicho={nichoPainel} className="flex-1" /> : null}
              {kpis.length > 0 ? (
                <div data-tour="resumo">
                  <KpiFaixa
                    itens={kpis.map((kpi) => ({
                      rotulo: kpi.rotulo,
                      valor: kpi.valor,
                      apoio: kpi.detalhe,
                      href: href(kpi.href),
                    }))}
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="inicio-resto" data-tour="espelho">
            {configuracao}
            <Panel title="Vale olhar">
              <AvisosDoInicio
                planosSolicitados={data.pendencias.planosSolicitados}
                estoqueBaixo={data.pendencias.produtosEstoqueBaixo}
                clubeHref={href("/clube")}
                produtosHref={href("/catalogo?tab=produtos")}
              />
              <ul className="space-y-4 text-[15px] leading-relaxed text-foreground">
                {insights.map((insight) => (
                  <li key={insight.id}>
                    {insight.texto}{" "}
                    <Link href={href(insight.href)} className="whitespace-nowrap font-medium underline underline-offset-4">
                      {(insight.cta ?? "Ver pets").replace(/\s*→$/, "")}
                    </Link>
                  </li>
                ))}
                <li>{dinheiro.dica.texto}</li>
              </ul>
            </Panel>
            {lateral}
            <CrescaCard
              titulo={`Cresça ${textoNegocio}`}
              desligados={desligados}
              ativando={ativando}
              onAtivar={ativar}
            />
        </div>
      </div>
    </main>
  );
}
