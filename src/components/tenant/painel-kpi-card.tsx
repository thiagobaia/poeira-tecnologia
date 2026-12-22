import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import type { PainelDashboardData } from "@/lib/painel-data";
import { CalendarDays, CircleDollarSign, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Peças dos KPIs do painel, no mesmo idioma do espelho: cartão claro,
 * rótulo em caixa alta com ícone, número grande e uma nota embaixo.
 */

export function KpiCard({
  icon: Icon,
  rotulo,
  destaque = false,
  className,
  children,
}: {
  icon: LucideIcon;
  rotulo: string;
  /** Filete laranja no topo — o número mais importante do bloco. */
  destaque?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("painel-kpi", destaque && "painel-kpi--destaque", className)}
    >
      <p className="painel-espelho-rotulo">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {rotulo}
      </p>
      {children}
    </div>
  );
}

export function KpiNumero({
  children,
  compacto = false,
  vazio = false,
  className,
}: {
  children: ReactNode;
  compacto?: boolean;
  /** Ainda sem dado ("—", zero sem contexto): tom apagado. */
  vazio?: boolean;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "painel-kpi-numero",
        compacto && "painel-kpi-numero--compacto",
        vazio && "painel-kpi-numero--vazio",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function KpiTexto({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={cn("painel-kpi-texto", className)}>{children}</p>;
}

export function KpiNota({ children }: { children: ReactNode }) {
  return <p className="painel-kpi-nota">{children}</p>;
}

export function KpiProgresso({
  rotulo,
  percentual,
}: {
  rotulo: string;
  percentual: number;
}) {
  const p = Math.max(0, Math.min(100, Math.round(percentual)));
  return (
    <div className="mt-auto pt-4">
      <div className="flex items-center justify-between text-xs text-aco">
        <span>{rotulo}</span>
        <span className="font-semibold tabular-nums text-concreto">{p}%</span>
      </div>
      <div
        className="painel-kpi-trilho"
        role="progressbar"
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={rotulo}
      >
        <div style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

/** Cabeçalho de bloco (eyebrow + título), igual ao do espelho. */
export function PainelSecaoTitulo({
  id,
  eyebrow,
  titulo,
  descricao,
}: {
  id?: string;
  eyebrow: string;
  titulo: string;
  descricao?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="painel-secao-eyebrow">{eyebrow}</p>
      <h2 id={id} className="mt-1 text-lg font-semibold text-concreto sm:text-xl">
        {titulo}
      </h2>
      {descricao ? <p className="mt-1 text-sm text-aco">{descricao}</p> : null}
    </div>
  );
}

/** Bloco "o dia" — cabeçalho no mesmo formato do espelho logo abaixo. */
export function PainelKpiSecao({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="painel-kpi-titulo" className="space-y-4">
      <PainelSecaoTitulo
        id="painel-kpi-titulo"
        eyebrow="Hoje"
        titulo="Como está o seu dia"
      />
      <div className="painel-kpi-grid">{children}</div>
    </section>
  );
}

export function DiaCard({
  rotulo,
  total,
  hoje,
}: {
  rotulo: string;
  total: number;
  hoje: PainelDashboardData["hoje"];
}) {
  return (
    <KpiCard icon={CalendarDays} rotulo={rotulo} destaque>
      <KpiNumero vazio={total === 0}>{total}</KpiNumero>
      <KpiTexto>
        {total === 0 ? (
          "Nenhum atendimento marcado pra hoje."
        ) : (
          <>
            <strong>{hoje.compareceu}</strong> atendidos ·{" "}
            <strong>{hoje.faltam}</strong> por atender
            {hoje.cancelados > 0 ? ` · ${hoje.cancelados} cancelados` : ""}
          </>
        )}
      </KpiTexto>
      {total > 0 ? (
        <KpiProgresso rotulo="Progresso do dia" percentual={hoje.progressoPercent} />
      ) : null}
    </KpiCard>
  );
}

export function ReceitaHojeCard({
  receitaHoje,
}: {
  receitaHoje: PainelDashboardData["receitaHoje"];
}) {
  const { breakdown } = receitaHoje;
  const partes = [
    { rotulo: "Serviços", valor: breakdown.servicos },
    { rotulo: "Produtos", valor: breakdown.produtos },
    { rotulo: "Planos", valor: breakdown.planos },
  ].filter((p) => p.valor > 0);

  return (
    <KpiCard icon={CircleDollarSign} rotulo="Receita hoje">
      <KpiNumero vazio={receitaHoje.valor === 0}>
        {formatarMoeda(receitaHoje.valor)}
      </KpiNumero>
      <KpiTexto
        className={
          receitaHoje.valor === 0
            ? undefined
            : receitaHoje.comparacao.positivo
              ? "text-status-confirmado"
              : "text-error"
        }
      >
        {receitaHoje.comparacao.texto}
      </KpiTexto>
      {partes.length > 0 || receitaHoje.ticketMedio != null ? (
        <div className="painel-kpi-chips">
          {receitaHoje.ticketMedio != null ? (
            <span>
              Ticket <b>{formatarMoeda(receitaHoje.ticketMedio)}</b>
            </span>
          ) : null}
          {partes.map((p) => (
            <span key={p.rotulo}>
              {p.rotulo} <b>{formatarMoeda(p.valor)}</b>
            </span>
          ))}
        </div>
      ) : null}
    </KpiCard>
  );
}
