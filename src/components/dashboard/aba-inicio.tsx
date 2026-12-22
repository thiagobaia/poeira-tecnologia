"use client";

import { HeroResumoBilling } from "@/components/dashboard/hero-resumo-billing";
import { PainelWeatherIcon } from "@/components/tenant/painel-weather-icon";
import type { ApresentacaoBillingUi } from "@/lib/apresentacao-billing";
import type { ContaNavFlags } from "@/lib/conta-nav-flags";
import {
  getSaudacaoPorHorario,
  isDiaPorHorarioLocal,
} from "@/lib/painel-greeting";
import { dedupeAsync } from "@/lib/dedupe-async";
import type { PainelClima } from "@/lib/painel-clima";
import { NichoIcon } from "@/components/tenant-public/nicho-icon";
import {
  enderecoPublico,
  urlPublicaUnidade,
} from "@/lib/unidade-endereco";
import { labelSubSegmento } from "@/lib/nicho";
import { ArrowRight, Lock, MapPin, Settings } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const CLIENT_CLIMA_TTL_MS = 60_000;
const CLIENT_UNIDADES_TTL_MS = 30_000;

type AccountStatus = "TRIAL" | "ATIVO" | "VENCIDO" | "CANCELADO";

type SubdominioResumo = {
  id: string;
  slug: string;
  nicho: string;
};

type Unidade = {
  id: string;
  nome: string;
  nicho: string;
  subSegmento?: string | null;
  principal: boolean;
  ativa: boolean;
  createdAt: string;
  subdominioId: string | null;
  subdominio: SubdominioResumo | null;
  dominioProprio?: string | null;
  dicaSitePublicoVistaEm?: string | null;
};

const NICHO_LABELS: Record<string, string> = {
  BARBEARIA: "Barbearia",
  ACADEMIA: "Academia",
  PETSHOP: "Pet shop",
  ESTETICA: "Estética",
};

/** Mesma cor de destaque que cada negócio tem no painel dele. */
const COR_NICHO: Record<string, string> = {
  BARBEARIA: "#1f5673",
  PETSHOP: "#b45309",
  ESTETICA: "#9e3f5c",
};

export type AbaInicioProps = {
  accountStatus: AccountStatus;
  nomeUsuario: string;
  dataRenovacao: string | null;
  valorMensal: number;
  account: {
    id: string;
    slugPrincipal: string;
    nome?: string;
    nomeConta?: string;
  };
  tenantUrl: string;
  cidade: string | null;
  estado: string | null;
  /** Apresentação por última ação — pinta o resumo do topo. */
  apresentacao: ApresentacaoBillingUi;
  nomePlanoExibicao?: string | null;
  metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | null;
  acessoUnidadePermitido?: boolean;
  mensagemBloqueioUnidade?: string | null;
  navFlags?: ContaNavFlags;
  onIrParaUnidades: () => void;
  onIrParaPlano: () => void;
  onIrParaDadosPessoais: () => void;
};

/** Uma unidade: o nome, o endereço e o botão que abre o painel já logado. */
function CartaoUnidade({
  unidade,
  siteUrl,
  acessoBloqueado,
  textoBloqueio,
  ctaBloqueio,
  onIrParaPlano,
  onIrParaUnidades,
}: {
  unidade: Unidade;
  siteUrl: string;
  acessoBloqueado: boolean;
  textoBloqueio: string;
  ctaBloqueio: string;
  onIrParaPlano: () => void;
  onIrParaUnidades: () => void;
}) {
  const endereco = enderecoPublico({
    slug: unidade.subdominio?.slug,
    dominioProprio: unidade.dominioProprio,
  });
  const tipo =
    labelSubSegmento(unidade.nicho, unidade.subSegmento) ??
    NICHO_LABELS[unidade.nicho] ??
    unidade.nicho;
  const fechada = acessoBloqueado || !unidade.ativa;

  return (
    <article className="conta-cartao flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span
          className="grid size-12 shrink-0 place-items-center rounded-full text-white"
          style={{ background: COR_NICHO[unidade.nicho] ?? "var(--accent)" }}
          aria-hidden
        >
          <NichoIcon nicho={unidade.nicho} className="size-6" />
        </span>
        <button
          type="button"
          onClick={onIrParaUnidades}
          className="-mr-2 -mt-1 grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
          aria-label={`Ajustes de ${unidade.nome}`}
          title="Ajustes da unidade"
        >
          <Settings className="size-[18px]" aria-hidden />
        </button>
      </div>
      <h3 className="mt-5 text-balance font-display text-xl font-semibold leading-tight tracking-tight text-foreground">
        {unidade.nome}
      </h3>
      <p className="mt-1 text-sm text-muted">{tipo}</p>
      <p className="mt-3 text-sm text-foreground [overflow-wrap:anywhere]">{endereco.primario}</p>
      {fechada ? (
        <p className="mt-3 flex items-start gap-2 text-sm text-muted">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          {acessoBloqueado ? textoBloqueio : "Unidade desativada"}
        </p>
      ) : null}
      <div className="mt-auto flex flex-wrap gap-2 pt-6">
        {acessoBloqueado ? (
          <button type="button" onClick={onIrParaPlano} className="conta-botao flex-1">
            {ctaBloqueio}
          </button>
        ) : unidade.ativa ? (
          <>
            <a
              href={`/dashboard/abrir?unidade=${encodeURIComponent(unidade.id)}`}
              data-tour="acessar-unidade"
              aria-label={`Abrir o painel de ${unidade.nome}`}
              className="conta-botao flex-1"
            >
              Abrir painel
              <ArrowRight className="size-4" aria-hidden />
            </a>
            <a
              href={siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Ver o site de ${unidade.nome}`}
              className="conta-botao conta-botao--claro"
            >
              Ver site
            </a>
          </>
        ) : (
          <button type="button" onClick={onIrParaUnidades} className="conta-botao conta-botao--claro flex-1">
            Reativar em Unidades
          </button>
        )}
      </div>
    </article>
  );
}

export function AbaInicio({
  accountStatus: _accountStatus,
  nomeUsuario,
  dataRenovacao,
  valorMensal,
  account,
  tenantUrl,
  cidade,
  estado,
  apresentacao,
  nomePlanoExibicao = null,
  metodoPagamento = null,
  acessoUnidadePermitido = true,
  mensagemBloqueioUnidade = null,
  navFlags,
  onIrParaUnidades,
  onIrParaPlano,
  onIrParaDadosPessoais,
}: AbaInicioProps) {
  const acessoBloqueado = !acessoUnidadePermitido;
  const textoBloqueio =
    mensagemBloqueioUnidade?.trim() || "Renove seu plano para acessar";
  const ctaBloqueio =
    textoBloqueio.toLowerCase().includes("checkout")
      ? "Refazer checkout"
      : textoBloqueio.toLowerCase().includes("reativ")
        ? "Reativar plano"
        : "Renove seu plano";
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [saudacao, setSaudacao] = useState(() => getSaudacaoPorHorario());
  const [isDayLocal, setIsDayLocal] = useState(() => isDiaPorHorarioLocal());
  const [clima, setClima] = useState<PainelClima | null>(null);
  const [climaCarregando, setClimaCarregando] = useState(true);

  const temEndereco = Boolean(cidade?.trim() && estado?.trim());
  const nomeConta =
    account.nomeConta?.trim() || nomeUsuario?.trim() || "bem-vindo";

  useEffect(() => {
    function syncHorarioLocal() {
      setSaudacao(getSaudacaoPorHorario());
      setIsDayLocal(isDiaPorHorarioLocal());
    }

    syncHorarioLocal();
    const intervalId = window.setInterval(syncHorarioLocal, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function carregar() {
      try {
        const data = await dedupeAsync(
          "dashboard:unidades",
          async () => {
            const res = await fetch("/api/unidades");
            if (!res.ok) throw new Error("falha ao carregar unidades");
            return res.json() as Promise<{ unidades?: Unidade[] }>;
          },
          { namespace: "client-fetch", ttlMs: CLIENT_UNIDADES_TTL_MS },
        );
        if (!cancelled) {
          setUnidades(data.unidades ?? []);
        }
      } catch {
        if (!cancelled) toast.error("Erro ao carregar unidades.");
      } finally {
        if (!cancelled) setCarregando(false);
      }
    }

    void carregar();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!temEndereco) {
      setClima({ kind: "unconfigured" });
      setClimaCarregando(false);
      return;
    }

    let cancelled = false;
    const cidadeKey = cidade?.trim() ?? "";
    const estadoKey = estado?.trim() ?? "";

    async function carregarClima() {
      setClimaCarregando(true);
      try {
        const params = new URLSearchParams();
        if (cidadeKey) params.set("cidade", cidadeKey);
        if (estadoKey) params.set("estado", estadoKey);
        const qs = params.toString();
        const data = await dedupeAsync(
          `dashboard:clima:${cidadeKey}|${estadoKey}`,
          async () => {
            const res = await fetch(
              `/api/dashboard/clima${qs ? `?${qs}` : ""}`,
            );
            if (!res.ok) {
              return { kind: "unavailable" } as PainelClima;
            }
            return (await res.json()) as PainelClima;
          },
          { namespace: "client-fetch", ttlMs: CLIENT_CLIMA_TTL_MS },
        );
        if (!cancelled) setClima(data);
      } catch {
        if (!cancelled) setClima({ kind: "unavailable" });
      } finally {
        if (!cancelled) setClimaCarregando(false);
      }
    }

    void carregarClima();
    return () => {
      cancelled = true;
    };
  }, [temEndereco, cidade, estado]);

  const ordenadas = useMemo(
    () => [...unidades].sort((a, b) => Number(b.ativa) - Number(a.ativa)),
    [unidades],
  );
  const semPlano = apresentacao.modo === "trial" || apresentacao.modo === "sem_plano";

  return (
    <div className="space-y-8">
      <header className="flex flex-col items-center gap-4 pb-4 text-center">
        <div className="min-w-0">
          <h1 className="text-balance font-display text-[36px] font-semibold leading-[1.05] tracking-[-0.045em] text-foreground sm:text-[52px]">
            {saudacao}, {nomeConta}
          </h1>
          <p className="mt-2 text-base text-muted">
            {ordenadas.length > 1
              ? "Escolha qual negócio você quer abrir."
              : "Sua conta, seu plano e o painel do seu negócio."}
          </p>
        </div>
        {!temEndereco ? (
          <button type="button" onClick={onIrParaDadosPessoais} className="conta-botao conta-botao--claro">
            <MapPin className="size-4" aria-hidden />
            Colocar meu endereço
          </button>
        ) : !climaCarregando && clima?.kind === "loaded" ? (
          <p
            className="flex items-center gap-2.5 text-foreground"
            aria-label={`Clima em ${clima.cidade}: ${clima.temperatura} graus, ${clima.condicao}`}
          >
            <PainelWeatherIcon weatherCode={clima.weatherCode} isDay={isDayLocal} className="size-9" />
            <span>
              <span className="block text-lg font-bold leading-tight tabular-nums">{clima.temperatura}°</span>
              <span className="block text-sm text-muted">{clima.cidade}</span>
            </span>
          </p>
        ) : null}
      </header>

      {(navFlags?.temNicho ?? true) ? (
        <section aria-labelledby="titulo-unidades">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="titulo-unidades" className="text-[17px] font-semibold tracking-tight text-foreground">
              {ordenadas.length === 1 ? "Seu negócio" : "Seus negócios"}
            </h2>
            {ordenadas.length > 0 ? (
              <button type="button" onClick={onIrParaUnidades} className="min-h-10 text-sm font-medium text-muted hover:text-foreground">
                Gerenciar unidades
              </button>
            ) : null}
          </div>
          {carregando ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Carregando unidades">
              {[0, 1, 2].map((i) => (
                <div key={i} className="conta-cartao h-[268px] animate-pulse motion-reduce:animate-none" />
              ))}
            </div>
          ) : ordenadas.length === 0 ? (
            <div className="conta-cartao flex flex-col items-center px-6 py-12 text-center">
              <p className="text-lg font-semibold text-foreground">Você ainda não tem nenhuma unidade</p>
              <p className="mt-1.5 text-sm text-muted">Crie a primeira para começar a usar o sistema.</p>
              <button type="button" onClick={onIrParaUnidades} className="conta-botao mt-6">
                Criar unidade
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {ordenadas.map((unidade) => (
                <CartaoUnidade
                  key={unidade.id}
                  unidade={unidade}
                  siteUrl={urlPublicaUnidade({
                    slug: unidade.subdominio?.slug,
                    dominioProprio: unidade.dominioProprio,
                    slugPrincipal: account.slugPrincipal,
                    tenantUrl,
                    unidadeId: unidade.id,
                  })}
                  acessoBloqueado={acessoBloqueado}
                  textoBloqueio={textoBloqueio}
                  ctaBloqueio={ctaBloqueio}
                  onIrParaPlano={onIrParaPlano}
                  onIrParaUnidades={onIrParaUnidades}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="conta-cartao flex flex-col items-start gap-4 p-6">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Conheça nossas soluções</h2>
            <p className="mt-1.5 text-[15px] text-muted">
              Agenda, clientes e site para barbearia, estética, academia e pet.
            </p>
          </div>
          <a href="/planos" className="conta-botao">
            Ver soluções
          </a>
        </section>
      )}

      <HeroResumoBilling
        apresentacao={apresentacao}
        valorMensal={valorMensal}
        nomePlano={nomePlanoExibicao}
        dataRenovacao={dataRenovacao}
        metodoPagamento={metodoPagamento}
        onIrParaPlano={onIrParaPlano}
        acao={
          semPlano ? (
            <a href="/precos" className="conta-botao">
              Escolher plano
            </a>
          ) : undefined
        }
      />
    </div>
  );
}
