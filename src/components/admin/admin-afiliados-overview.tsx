"use client";

import { AdminAfiliadosMiniChart } from "@/components/admin/admin-afiliados-mini-chart";
import { AdminAfiliadosBusca } from "@/components/admin/admin-afiliados-busca";
import { AdminAfiliadosDrawer } from "@/components/admin/admin-afiliados-drawer";
import { AdminAfiliadosSaques } from "@/components/admin/admin-afiliados-saques";
import { AdminCard } from "@/components/admin/admin-page-shell";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import {
  ArrowUpRight,
  BadgeCheck,
  BadgeMinus,
  Handshake,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { useState } from "react";

type Serie = { mes: string; valor: number };

type TopIndicacao = {
  id: string;
  nome: string;
  totalCadastros: number;
  totalClientesAtivos: number;
};

type TopComissao = {
  id: string;
  nome: string;
  totalComissaoPaga: number;
  totalComissaoDisponivel: number;
};

type OverviewData = {
  totalAfiliados: number;
  ativos: number;
  inativos: number;
  indicacoesMes: number;
  indicacoesMesAnterior: number;
  saquesPendentes: { total: number; valor: number };
  saquesPagosMes: { total: number; valor: number };
  seriesCrescimento: Serie[];
  seriesIndicacoes: Serie[];
  seriesComissoes: Serie[];
  topPorIndicacoes: TopIndicacao[];
  topPorComissao: TopComissao[];
};

type Aba = "overview" | "buscar" | "saques-pendentes" | "saques-pagos";

export function AdminAfiliadosOverview({
  overview,
}: {
  overview: OverviewData;
}) {
  const [aba, setAba] = useState<Aba>("overview");
  const [afiliadoAbertoId, setAfiliadoAbertoId] = useState<string | null>(null);

  const percentualCrescimentoIndicacoes =
    overview.indicacoesMesAnterior === 0
      ? overview.indicacoesMes > 0
        ? 100
        : 0
      : Math.round(
          ((overview.indicacoesMes - overview.indicacoesMesAnterior) /
            overview.indicacoesMesAnterior) *
            100,
        );

  return (
    <div className="space-y-6">
      <nav className="admin-pilula inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1">
        {[
          { id: "overview" as const, label: "Visão geral" },
          { id: "buscar" as const, label: "Buscar afiliados" },
          {
            id: "saques-pendentes" as const,
            label: `Saques pendentes${overview.saquesPendentes.total > 0 ? ` (${overview.saquesPendentes.total})` : ""}`,
          },
          { id: "saques-pagos" as const, label: "Saques pagos" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setAba(t.id)}
            className={cn(
              "h-9 whitespace-nowrap rounded-full px-4 text-sm font-medium transition",
              aba === t.id ? "bg-foreground text-background" : "text-muted hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {aba === "overview" ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <AdminCard className="rounded-[22px] p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">
                  Total de afiliados
                </p>
                <Handshake className="h-4 w-4 text-muted" aria-hidden />
              </div>
              <p className="mt-2 font-display text-3xl font-bold text-foreground">
                {overview.totalAfiliados}
              </p>
              <AdminAfiliadosMiniChart
                data={overview.seriesCrescimento}
                color="var(--accent)"
              />
              <p className="mt-1 text-xs text-muted">Cadastros por mês</p>
            </AdminCard>

            <AdminCard className="rounded-[22px] p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">
                  Ativos vs inativos
                </p>
                <Users className="h-4 w-4 text-muted" aria-hidden />
              </div>
              <div className="mt-3 flex items-baseline gap-3">
                <p className="font-display text-3xl font-bold text-foreground">
                  {overview.ativos}
                </p>
                <p className="text-sm text-muted">
                  ativos · {overview.inativos} inativos
                </p>
              </div>
              <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="bg-emerald-500"
                  style={{
                    width: `${
                      overview.totalAfiliados === 0
                        ? 0
                        : (overview.ativos / overview.totalAfiliados) * 100
                    }%`,
                  }}
                />
                <div
                  className="bg-amber-500"
                  style={{
                    width: `${
                      overview.totalAfiliados === 0
                        ? 0
                        : (overview.inativos / overview.totalAfiliados) * 100
                    }%`,
                  }}
                />
              </div>
              <p className="mt-2 flex items-center gap-3 text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                  <BadgeCheck className="h-3 w-3 text-emerald-500" /> Ativos
                </span>
                <span className="inline-flex items-center gap-1">
                  <BadgeMinus className="h-3 w-3 text-amber-500" /> Inativos
                </span>
              </p>
            </AdminCard>

            <AdminCard className="rounded-[22px] p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">
                  Indicações no mês
                </p>
                <TrendingUp className="h-4 w-4 text-muted" aria-hidden />
              </div>
              <div className="mt-2 flex items-baseline gap-3">
                <p className="font-display text-3xl font-bold text-foreground">
                  {overview.indicacoesMes}
                </p>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
                    percentualCrescimentoIndicacoes >= 0
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "bg-red-500/10 text-red-600",
                  )}
                >
                  <ArrowUpRight
                    className={cn(
                      "h-3 w-3",
                      percentualCrescimentoIndicacoes < 0 && "rotate-180",
                    )}
                  />
                  {percentualCrescimentoIndicacoes}%
                </span>
              </div>
              <AdminAfiliadosMiniChart
                data={overview.seriesIndicacoes}
                color="#10b981"
              />
              <p className="mt-1 text-xs text-muted">Últimos 6 meses</p>
            </AdminCard>

            <AdminCard className="rounded-[22px] p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">
                  Comissões pagas (mês)
                </p>
                <Wallet className="h-4 w-4 text-muted" aria-hidden />
              </div>
              <p className="mt-2 font-display text-3xl font-bold text-foreground">
                {formatarMoeda(overview.saquesPagosMes.valor)}
              </p>
              <AdminAfiliadosMiniChart
                data={overview.seriesComissoes}
                color="#f59e0b"
                format={(v) => formatarMoeda(v)}
              />
              <p className="mt-1 text-xs text-muted">Últimos 6 meses</p>
            </AdminCard>

            <AdminCard
              className={cn(
                "rounded-[22px] p-5",
                overview.saquesPendentes.total > 0 &&
                  "border-amber-500/40 bg-amber-500/[0.03]",
              )}
            >
              <p className="text-sm font-medium text-foreground">
                Saques pendentes
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <p
                  className={cn(
                    "font-display text-3xl font-bold",
                    overview.saquesPendentes.total > 0
                      ? "text-amber-600"
                      : "text-foreground",
                  )}
                >
                  {overview.saquesPendentes.total}
                </p>
                <p className="text-sm text-muted">saque(s)</p>
              </div>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {formatarMoeda(overview.saquesPendentes.valor)}
              </p>
              {overview.saquesPendentes.total > 0 ? (
                <button
                  type="button"
                  onClick={() => setAba("saques-pendentes")}
                  className="mt-3 text-sm font-semibold text-[var(--accent)] hover:underline"
                >
                  Aprovar agora →
                </button>
              ) : null}
            </AdminCard>

            <AdminCard className="rounded-[22px] p-5">
              <p className="text-sm font-medium text-foreground">
                Saques pagos (mês)
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-foreground">
                {overview.saquesPagosMes.total}
              </p>
              <p className="mt-1 text-sm text-muted">
                {formatarMoeda(overview.saquesPagosMes.valor)}
              </p>
            </AdminCard>

            <AdminCard className="rounded-[22px] p-5 xl:col-span-2">
              <p className="text-sm font-medium text-foreground">
                Top 5 por indicações
              </p>
              {overview.topPorIndicacoes.length === 0 ? (
                <div className="mt-3 rounded-[16px] bg-foreground/[0.03] px-4 py-6 text-center">
                  <p className="text-sm font-medium text-foreground">Ninguém indicou ainda</p>
                  <p className="mt-1 text-xs text-muted">Quem trouxer mais clientes aparece aqui, com quantos estão pagando.</p>
                </div>
              ) : (
                <ol className="mt-3 space-y-2">
                  {overview.topPorIndicacoes.map((a, i) => {
                    const max = Math.max(
                      ...overview.topPorIndicacoes.map(
                        (t) => t.totalClientesAtivos || t.totalCadastros,
                      ),
                    );
                    const valor = a.totalClientesAtivos || a.totalCadastros;
                    const percent = max === 0 ? 0 : (valor / max) * 100;
                    return (
                      <li key={a.id} className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground/[0.05] text-xs font-bold text-muted">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {a.nome}
                          </p>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-border">
                            <div
                              className="admin-barra-ativa h-full rounded-full"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-foreground">
                          {a.totalClientesAtivos} ativos ·{" "}
                          <span className="text-muted">
                            {a.totalCadastros} total
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </AdminCard>
          </div>
        </div>
      ) : null}

      {aba === "buscar" ? (
        <AdminAfiliadosBusca onAbrir={(id) => setAfiliadoAbertoId(id)} />
      ) : null}

      {aba === "saques-pendentes" ? (
        <AdminAfiliadosSaques status="SOLICITADO" />
      ) : null}

      {aba === "saques-pagos" ? (
        <AdminAfiliadosSaques status="PAGO" />
      ) : null}

      {afiliadoAbertoId ? (
        <AdminAfiliadosDrawer
          afiliadoId={afiliadoAbertoId}
          onFechar={() => setAfiliadoAbertoId(null)}
        />
      ) : null}
    </div>
  );
}
