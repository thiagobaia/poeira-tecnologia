import { ComercialDashboardClima } from "@/components/comercial/comercial-dashboard-clima";
import { ComercialDashboardSparkline } from "@/components/comercial/comercial-dashboard-sparkline";
import { cn } from "@/lib/cn";
import { getSaudacaoPorHorario } from "@/lib/painel-greeting";
import { getPainelClima, type PainelClima } from "@/lib/painel-clima";
import type { PerformanceSparkPoint } from "@/lib/campanhas";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  FileEdit,
  Megaphone,
  Plus,
  Settings,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type CampanhaCurta = {
  id: string;
  nome: string;
  inicioEm: Date;
  fimEm: Date;
  atualizadaEm: Date;
};

type PerformanceMetricas = {
  totalAssinaturasMes: number;
  receitaMes: number;
  variacaoReceita: number;
  variacaoAssinaturas: number;
  sparkline: PerformanceSparkPoint[];
};

type AtividadeItem = {
  id: string;
  tipo: string;
  criadaEm: Date;
  campanha: { id: string; nome: string };
};

export type ComercialDashboardProps = {
  nome: string;
  isSuperAdmin: boolean;
  ativas: number;
  aguardando: number;
  rascunhos: number;
  proxima: { id: string; nome: string; inicioEm: Date } | null;
  ativasLista: CampanhaCurta[];
  aguardandoLista: CampanhaCurta[];
  rascunhosLista: CampanhaCurta[];
  performance: PerformanceMetricas;
  ultimaAguardandoEm: Date | null;
  atividadeRecente: AtividadeItem[];
  localizacao: {
    cidade: string | null;
    estado: string | null;
    latitude: number | null;
    longitude: number | null;
  };
};

function formatMoeda(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: valor >= 1000 ? 0 : 2,
  }).format(valor);
}

function formatPercent(valor: number): string {
  const abs = Math.abs(valor);
  if (abs < 0.5) return "0%";
  return `${valor > 0 ? "+" : ""}${valor.toFixed(0)}%`;
}

function restanteAte(fim: Date, agora: Date): string {
  const ms = fim.getTime() - agora.getTime();
  if (ms <= 0) return "encerra hoje";
  const dias = Math.ceil(ms / (24 * 60 * 60 * 1000));
  if (dias === 1) return "termina em 1 dia";
  return `termina em ${dias} dias`;
}

function countdownLabel(inicio: Date, agora: Date) {
  const ms = inicio.getTime() - agora.getTime();
  if (ms <= 0) return "já começou";
  const dias = Math.floor(ms / (24 * 60 * 60 * 1000));
  const horas = Math.floor((ms % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  if (dias > 0) return `${dias}d ${horas}h`;
  const min = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000));
  if (horas > 0) return `${horas}h ${min}min`;
  return `${min} min`;
}

function tempoRelativo(data: Date, agora: Date): string {
  const ms = agora.getTime() - data.getTime();
  if (ms < 60_000) return "agora";
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `há ${min} min`;
  const horas = Math.floor(min / 60);
  if (horas < 24) return `há ${horas}h`;
  const dias = Math.floor(horas / 24);
  if (dias === 1) return "ontem";
  return `há ${dias}d`;
}

const EVENTO_LABEL: Record<string, string> = {
  CRIADA: "Criou a campanha",
  EDITADA: "Editou a campanha",
  ENVIADA_REVISAO: "Enviou para revisão",
  APROVADA: "Campanha aprovada",
  REVISAO_SOLICITADA: "Revisão solicitada",
  CANCELADA: "Campanha cancelada",
};

function VariacaoPill({ valor }: { valor: number }) {
  if (Math.abs(valor) < 0.5) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] px-2 py-0.5 text-xs font-semibold text-muted">
        estável
      </span>
    );
  }
  const positivo = valor > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
        positivo
          ? "bg-emerald-500/10 text-emerald-600"
          : "bg-red-500/10 text-red-500",
      )}
    >
      {positivo ? (
        <ArrowUpRight className="h-3 w-3" aria-hidden />
      ) : (
        <ArrowDownRight className="h-3 w-3" aria-hidden />
      )}
      {formatPercent(valor)}
    </span>
  );
}

function ListaCurta({
  itens,
  agora,
  modo,
}: {
  itens: CampanhaCurta[];
  agora: Date;
  modo: "restante" | "inicio" | "atualizado";
}) {
  if (itens.length === 0) {
    return <p className="mt-4 text-[15px] text-muted">Nenhuma no momento.</p>;
  }
  return (
    <ul className="mt-4 space-y-2.5">
      {itens.map((c) => (
        <li key={c.id}>
          <Link
            href={`/comercial/campanhas/${c.id}`}
            className="group flex items-baseline justify-between gap-3 text-[15px]"
          >
            <span className="min-w-0 truncate font-medium text-foreground transition group-hover:text-[var(--accent)]">
              {c.nome}
            </span>
            <span className="shrink-0 tabular-nums text-sm text-muted">
              {modo === "restante"
                ? restanteAte(c.fimEm, agora)
                : modo === "inicio"
                  ? tempoRelativo(c.atualizadaEm, agora)
                  : `editado ${tempoRelativo(c.atualizadaEm, agora)}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NeonCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <article className={cn("comercial-neon-card p-5", className)}>
      {children}
    </article>
  );
}

function CardTitulo({
  title,
  href,
  Icon,
  iconClassName,
}: {
  title: string;
  href?: string;
  Icon: typeof Clock;
  iconClassName?: string;
}) {
  const label = (
    <span className="text-[12px] font-semibold uppercase tracking-wider text-muted">
      {title}
    </span>
  );
  return (
    <div className="flex items-start justify-between gap-3">
      {href ? (
        <Link
          href={href}
          className="rounded-md transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
        >
          {label}
        </Link>
      ) : (
        label
      )}
      <Icon
        className={cn("h-4 w-4 shrink-0 text-[var(--accent)]", iconClassName)}
        aria-hidden
      />
    </div>
  );
}

async function carregarClimaPara(loc: ComercialDashboardProps["localizacao"]) {
  return getPainelClima({
    latitude: loc.latitude,
    longitude: loc.longitude,
    cidade: loc.cidade,
    estado: loc.estado,
    logradouro: null,
    bairro: null,
    cep: null,
  });
}

export async function ComercialDashboard({
  nome,
  isSuperAdmin,
  ativas,
  aguardando,
  rascunhos,
  proxima,
  ativasLista,
  aguardandoLista,
  rascunhosLista,
  performance,
  ultimaAguardandoEm,
  atividadeRecente,
  localizacao,
}: ComercialDashboardProps) {
  const saudacao = getSaudacaoPorHorario();
  const agora = new Date();

  const temLocalizacao = Boolean(
    (localizacao.latitude != null && localizacao.longitude != null) ||
      (localizacao.cidade && localizacao.estado),
  );

  const clima: PainelClima = temLocalizacao
    ? await carregarClimaPara(localizacao)
    : { kind: "unconfigured" };

  const aguardandoTitulo = isSuperAdmin
    ? "Aguardando sua aprovação"
    : "Aguardando Admin";

  const proximaFaixa = proxima
    ? proxima.inicioEm.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
      })
    : null;

  const temPerformance = performance.totalAssinaturasMes > 0;

  return (
    <section className="comercial-page-card">
      <header className="mb-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)] lg:items-start">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted">
            Painel Comercial
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
            {saudacao}, {nome}
          </h1>
          <p className="mt-1.5 max-w-xl text-[15px] text-muted">
            Crie campanhas de preço para planos e pacotes. O Admin aprova antes
            de aparecerem em /precos.
          </p>
        </div>
        <ComercialDashboardClima
          clima={clima}
          configuracoesHref="/comercial/configuracoes?tab=perfil"
        />
      </header>

      {/* KPI strip */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="comercial-inner-card flex items-center gap-3 p-3.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-semibold tabular-nums text-foreground">
              {ativas}
            </p>
            <p className="text-xs text-muted">Campanhas ativas</p>
          </div>
        </div>

        <div className="comercial-inner-card flex items-center gap-3 p-3.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--status-aguardando)_16%,transparent)] text-[var(--status-aguardando)]">
            <Clock className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-semibold tabular-nums text-foreground">
              {aguardando}
            </p>
            <p className="text-xs text-muted">
              Aguardando
              {ultimaAguardandoEm
                ? ` · ${tempoRelativo(ultimaAguardandoEm, agora)}`
                : ""}
            </p>
          </div>
        </div>

        <div className="comercial-inner-card flex items-center gap-3 p-3.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]">
            <Clock className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            {proxima ? (
              <>
                <p className="text-xl font-semibold tabular-nums text-foreground">
                  {countdownLabel(proxima.inicioEm, agora)}
                </p>
                <p className="text-xs text-muted">
                  Próxima · {proximaFaixa}
                </p>
              </>
            ) : (
              <>
                <p className="text-[15px] font-medium text-muted">Sem dados</p>
                <p className="text-xs text-muted">Próxima começa em</p>
              </>
            )}
          </div>
        </div>

        <div className="comercial-inner-card flex items-center gap-3 p-3.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]">
            <TrendingUp className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            {performance.receitaMes > 0 ? (
              <>
                <p className="flex flex-wrap items-center gap-2 text-xl font-semibold tabular-nums text-foreground">
                  {formatMoeda(performance.receitaMes)}
                  <VariacaoPill valor={performance.variacaoReceita} />
                </p>
                <p className="text-xs text-muted">Receita c/ campanha</p>
              </>
            ) : (
              <>
                <p className="text-[15px] font-medium text-muted">Sem dados</p>
                <p className="text-xs text-muted">Receita c/ campanha</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Grid 2×2 */}
      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <NeonCard>
          <CardTitulo
            title="Campanhas ativas"
            href="/comercial/campanhas?status=APROVADA"
            Icon={Megaphone}
          />
          <div className="mt-3 flex items-baseline gap-3">
            <p className="font-display text-[32px] font-semibold leading-none tabular-nums text-foreground">
              {ativas}
            </p>
            <span className="text-sm text-muted">
              {ativas === 1 ? "campanha rodando" : "campanhas rodando"}
            </span>
          </div>
          <ListaCurta itens={ativasLista} agora={agora} modo="restante" />
          <Link
            href="/comercial/campanhas?status=APROVADA"
            className="mt-4 inline-flex text-sm font-medium text-muted transition hover:text-foreground"
          >
            Ver todas →
          </Link>
        </NeonCard>

        <NeonCard>
          <CardTitulo
            title={aguardandoTitulo}
            href="/comercial/campanhas?status=EM_REVISAO"
            Icon={Clock}
            iconClassName="text-[var(--status-aguardando)]"
          />
          <div className="mt-3 flex items-baseline gap-3">
            <p className="font-display text-[32px] font-semibold leading-none tabular-nums text-foreground">
              {aguardando}
            </p>
            <span className="text-sm text-muted">
              {aguardando === 1 ? "campanha aguardando" : "campanhas aguardando"}
            </span>
          </div>
          <ListaCurta itens={aguardandoLista} agora={agora} modo="inicio" />
          <Link
            href="/comercial/campanhas?status=EM_REVISAO"
            className="mt-4 inline-flex text-sm font-medium text-muted transition hover:text-foreground"
          >
            Ver todas →
          </Link>
        </NeonCard>

        <NeonCard>
          <CardTitulo
            title="Performance"
            href="/comercial/relatorios"
            Icon={TrendingUp}
            iconClassName="text-emerald-600"
          />
          <div className="mt-3 flex items-baseline gap-3">
            <p className="font-display text-[32px] font-semibold leading-none tabular-nums text-foreground">
              {performance.totalAssinaturasMes}
            </p>
            <span className="text-sm text-muted">
              {performance.totalAssinaturasMes === 1
                ? "assinatura no mês"
                : "assinaturas no mês"}
            </span>
            {temPerformance ? (
              <VariacaoPill valor={performance.variacaoAssinaturas} />
            ) : null}
          </div>
          {temPerformance ? (
            <>
              <ComercialDashboardSparkline data={performance.sparkline} />
              <p className="mt-3 text-xs text-muted">
                Últimos 7 dias · conversões atribuídas a campanhas
              </p>
            </>
          ) : (
            <p className="mt-3 text-[15px] text-muted">
              Sem assinaturas via campanha ainda.
            </p>
          )}
          <Link
            href="/comercial/relatorios"
            className="mt-3 inline-flex text-sm font-medium text-muted transition hover:text-foreground"
          >
            Ver relatórios →
          </Link>
        </NeonCard>

        <NeonCard>
          <CardTitulo
            title="Rascunhos"
            href="/comercial/campanhas?status=RASCUNHO"
            Icon={FileEdit}
          />
          <div className="mt-3 flex items-baseline gap-3">
            <p className="font-display text-[32px] font-semibold leading-none tabular-nums text-foreground">
              {rascunhos}
            </p>
            <span className="text-sm text-muted">
              {rascunhos === 1 ? "rascunho" : "rascunhos"}
            </span>
          </div>
          <ListaCurta itens={rascunhosLista} agora={agora} modo="atualizado" />
          <Link
            href="/comercial/campanhas?status=RASCUNHO"
            className="mt-4 inline-flex text-sm font-medium text-muted transition hover:text-foreground"
          >
            Ver todos →
          </Link>
        </NeonCard>
      </div>

      {/* Atividade recente */}
      <div className="comercial-inner-card mb-5 p-4 sm:p-5">
        <h2 className="text-[12px] font-semibold uppercase tracking-wider text-muted">
          Atividade recente
        </h2>
        {atividadeRecente.length === 0 ? (
          <p className="mt-3 text-[15px] text-muted">
            Nenhuma atividade recente.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {atividadeRecente.map((ev) => (
              <li key={ev.id} className="flex items-start gap-3 text-[15px]">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="text-foreground">
                    <span className="font-medium">
                      {EVENTO_LABEL[ev.tipo] ?? ev.tipo}
                    </span>
                    {" · "}
                    <Link
                      href={`/comercial/campanhas/${ev.campanha.id}`}
                      className="text-muted transition hover:text-[var(--accent)]"
                    >
                      {ev.campanha.nome}
                    </Link>
                  </p>
                  <p className="text-xs text-muted">
                    {tempoRelativo(ev.criadaEm, agora)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Ações rápidas */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/comercial/campanhas/nova"
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Nova campanha
        </Link>
        <Link
          href="/comercial/relatorios"
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-transparent px-4 py-2.5 text-[15px] font-medium text-foreground transition hover:border-[var(--accent)]/40 hover:bg-[color-mix(in_srgb,var(--accent)_4%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
        >
          <BarChart3 className="h-4 w-4 text-[var(--accent)]" aria-hidden />
          Ver relatórios
        </Link>
        <Link
          href="/comercial/configuracoes"
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-transparent px-4 py-2.5 text-[15px] font-medium text-foreground transition hover:border-[var(--accent)]/40 hover:bg-[color-mix(in_srgb,var(--accent)_4%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
        >
          <Settings className="h-4 w-4 text-muted" aria-hidden />
          Configurações
        </Link>
      </div>
    </section>
  );
}
