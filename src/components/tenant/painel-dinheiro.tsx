"use client";

import { alternarModulo } from "@/actions/tenant/modulos";
import type { RegistroRapidoResultado } from "@/actions/tenant/registro-rapido";
import {
  MetaCelebracao,
  useCelebracaoPendente,
} from "@/components/tenant/metas-caixinha";
import {
  RegistroRapidoModal,
  precoCurto,
} from "@/components/tenant/registro-rapido-modal";
import { HeroiDoDia } from "@/components/tenant/inicio/heroi-do-dia";
import { IconeModulo } from "@/components/tenant/inicio/icone-modulo";
import {
  AvisosDoInicio,
  MovimentoCartao,
  SumidosCartao,
  type SumidosResumo,
} from "@/components/tenant/inicio/numeros-do-inicio";
import { MissaoCard } from "@/components/tenant/dashboard/missao-card";
import { Button } from "@/components/ui/button";
import type { ModoOperacao } from "@/generated/prisma/client";
import { cn } from "@/lib/cn";
import { Panel, PanelRows } from "@/components/ui/panel";
import { MODULOS, type Modulo } from "@/lib/modulos-unidade";
import type { PainelClima } from "@/lib/painel-clima";
import type { Missao, MissaoAcao } from "@/lib/missao-dashboard";
import type {
  PainelDinheiroData,
  PendenciasDashboard,
  ServicoRegistro,
} from "@/lib/painel-dinheiro";
import { resolveTenantHref } from "@/lib/tenant-href";
import { BotoesDoDia } from "@/components/tenant/painel-agenda-acoes";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

/**
 * Painel "dinheiro primeiro" da barbearia vinda do diagnóstico: em 1 segundo
 * o dono vê quanto fez hoje, na semana e no mês; o botão de registrar é a
 * ação nº 1; metas e dica ficam do lado.
 */

type Celebracao = { metaId: string; nome: string; dias: number };

export function PainelDinheiro({
  basePath,
  tenantSlug,
  modo,
  data,
  servicos,
  modulosAtivos,
  projecao,
  nome,
  clima,
  missao,
  pendencias,
  lateral,
  configuracao,
  avisos,
  sumidos = null,
}: {
  basePath: string;
  tenantSlug: string;
  modo: ModoOperacao;
  data: PainelDinheiroData;
  servicos: ServicoRegistro[];
  modulosAtivos: string[];
  /** Card "Projeção do diagnóstico" (renderizado no servidor). */
  projecao?: ReactNode;
  /** Nome pra saudação ("Boa tarde, Ana"). */
  nome: string;
  clima: PainelClima;
  /** Próxima ação sugerida (uma por vez); null = nada a sugerir. */
  missao: Missao | null;
  /** Avisos acima dos números (agenda do dia, planos, estoque). */
  pendencias?: PendenciasDashboard;
  /** Cartão do site, na coluna da direita. */
  lateral?: ReactNode;
  /** O que falta configurar (some quando está tudo pronto). */
  configuracao?: ReactNode;
  /** Pergunta que precisa de resposta hoje (conta variável vencida). */
  avisos?: ReactNode;
  sumidos?: SumidosResumo | null;
}) {
  const router = useRouter();
  const [registro, setRegistro] = useState<null | { ontem: boolean }>(null);
  const criarMeta = () => router.push(resolveTenantHref(basePath, "/metas/nova"));
  const [celebracaoRegistro, setCelebracao] = useState<Celebracao | null>(null);
  const [autoDispensada, setAutoDispensada] = useState(false);
  const [ativando, setAtivando] = useState<string | null>(null);
  const [, start] = useTransition();
  const { meta } = data;
  const desligados = MODULOS.filter((m) => !modulosAtivos.includes(m.id));
  // Meta batida fora do registro rápido (ex.: receita lançada no Financeiro).
  const pendente = useCelebracaoPendente(meta);
  const celebracao = celebracaoRegistro ?? (autoDispensada ? null : pendente);
  function fecharCelebracao() {
    setCelebracao(null);
    setAutoDispensada(true);
  }

  function aoRegistrar(r: RegistroRapidoResultado) {
    setRegistro(null);
    toast.success(r.message);
    router.refresh();
    if (r.metaConquistada && meta) {
      setCelebracao({ metaId: meta.id, ...r.metaConquistada });
    }
  }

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
      router.push(resolveTenantHref(basePath, m.subpath));
    });
  }

  function acaoMissao(acao: MissaoAcao) {
    if (acao === "registrar") setRegistro({ ontem: false });
    else if (acao === "criar-meta") criarMeta();
    else if (acao === "montar-site") router.push(resolveTenantHref(basePath, "/meu-site"));
    else {
      const modulo = MODULOS.find((m) => m.id === "produtos");
      if (modulo) ativar(modulo);
    }
  }

  const metasHref = resolveTenantHref(basePath, "/metas");
  const financeiroHref = resolveTenantHref(basePath, "/financeiro");
  // A meta já tem o cartão dela: não repete como sugestão.
  const missaoVisivel = missao?.id === "primeira-meta" ? null : missao;

  const acaoPrincipal =
    modo === "AGENDAMENTO" ? (
      <BotoesDoDia tenantSlug={tenantSlug} />
    ) : (
      <button
        type="button"
        onClick={() => setRegistro({ ontem: false })}
        className="plataforma-btn-coral h-11 gap-2 px-5"
      >
        <Plus className="size-4" strokeWidth={2.5} aria-hidden />
        Registrar atendimento
      </button>
    );

  return (
    <main className="painel-page text-base">
      <div className="inicio-limpo space-y-4">
        <HeroiDoDia
          nicho="BARBEARIA"
          tenantSlug={tenantSlug}
          nome={nome}
          clima={clima}
          acoes={acaoPrincipal}
          data={data}
          comDinheiro
          agendaHref={resolveTenantHref(basePath, "/agenda")}
          financeiroHref={financeiroHref}
          metasHref={metasHref}
          onCriarMeta={criarMeta}
        />
        {avisos}

        <div className="grid gap-4 lg:grid-cols-12">
          <MovimentoCartao
            data={data}
            href={financeiroHref}
            nicho="BARBEARIA"
            className={sumidos ? "lg:col-span-8" : "lg:col-span-12"}
          />
          {sumidos ? <SumidosCartao sumidos={sumidos} nicho="BARBEARIA" className="lg:col-span-4" /> : null}
        </div>

        <div className="inicio-resto">
            {configuracao}
            {missaoVisivel ? (
              <MissaoCard
                key={missaoVisivel.id}
                tenantSlug={tenantSlug}
                missao={missaoVisivel}
                ocupado={ativando !== null}
                onAcao={acaoMissao}
              />
            ) : null}
            {projecao ? (
              <Panel title="Projeção do diagnóstico">
                {projecao}
                {data.realVsProjecao !== null ? (
                  <p className="mt-3 border-t border-border pt-3 text-center text-sm text-aco">
                    Real vs projeção (7 dias):{" "}
                    <strong
                      className={cn(
                        "tabular-nums",
                        data.realVsProjecao >= 0
                          ? "plataforma-texto-sucesso"
                          : "plataforma-texto-perigo",
                      )}
                    >
                      {data.realVsProjecao > 0 ? "+" : ""}
                      {data.realVsProjecao}%
                    </strong>
                  </p>
                ) : null}
              </Panel>
            ) : null}
            <Panel
              title="Vale olhar"
              footer={
                data.dica.botao ? (
                  <Button variant="secondary" size="sm" onClick={() => setRegistro({ ontem: true })}>
                    {data.dica.botao.rotulo}
                  </Button>
                ) : null
              }
            >
              <AvisosDoInicio
                planosSolicitados={pendencias?.planosSolicitados ?? 0}
                estoqueBaixo={pendencias?.produtosEstoqueBaixo ?? 0}
                clubeHref={resolveTenantHref(basePath, "/clube")}
                produtosHref={resolveTenantHref(basePath, "/catalogo?tab=produtos")}
              />
              <p className="text-[15px] leading-relaxed text-foreground">{data.dica.texto}</p>
            </Panel>
            {lateral}
            <CrescaCard
              titulo="Cresça sua barbearia"
              desligados={desligados}
              ativando={ativando}
              onAtivar={ativar}
            />
        </div>
      </div>

      {registro ? (
        <RegistroRapidoModal
          tenantSlug={tenantSlug}
          servicos={servicos}
          ontem={registro.ontem}
          onClose={() => setRegistro(null)}
          onRegistrado={aoRegistrar}
        />
      ) : null}
      {celebracao ? (
        <MetaCelebracao
          tenantSlug={tenantSlug}
          metaId={celebracao.metaId}
          nome={celebracao.nome}
          dias={celebracao.dias}
          onClose={fecharCelebracao}
          onCriarProxima={() => {
            fecharCelebracao();
            criarMeta();
          }}
        />
      ) : null}
    </main>
  );
}

/** Módulos desligados com o botão de ativar (some quando está tudo ligado). */
export function CrescaCard({
  titulo,
  desligados,
  ativando,
  onAtivar,
}: {
  titulo: string;
  desligados: readonly Modulo[];
  ativando: string | null;
  onAtivar: (m: Modulo) => void;
}) {
  return desligados.length > 0 ? (
    <Panel title={titulo} padded={false} className="cresca">
      <p className="border-b border-border px-5 py-3 text-sm text-aco">
        Ligue só o que fizer sentido. Dá pra desligar depois.
      </p>
      <PanelRows>
        {desligados.map((m) => (
          <li key={m.id} className="flex items-center gap-4 px-5 py-4">
            <IconeModulo id={m.id} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-foreground">{m.nome}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-aco">{m.frase}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="shrink-0"
              disabled={ativando !== null}
              onClick={() => onAtivar(m)}
            >
              {ativando === m.id ? "Ativando…" : "Ativar"}
            </Button>
          </li>
        ))}
      </PanelRows>
    </Panel>
  ) : null;
}
