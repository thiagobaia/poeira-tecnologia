"use client";

import type { ComercialRelatoriosData } from "@/lib/comercial-relatorios";
import { cn } from "@/lib/cn";
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileDown,
  FileEdit,
  FileSpreadsheet,
  FileText,
  Layers,
  Plus,
  Printer,
  XCircle,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

type PlanoOpt = { id: string; nome: string };

type Props = {
  data: ComercialRelatoriosData;
  planos: PlanoOpt[];
  filtros: {
    periodo: string;
    status: string;
    alvoId: string;
  };
};

const PERIODOS = [
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
  { value: "90d", label: "90 dias" },
] as const;

const STATUS_OPTS = [
  { value: "", label: "Todos os status" },
  { value: "RASCUNHO", label: "Rascunho" },
  { value: "EM_REVISAO", label: "Em revisão" },
  { value: "APROVADA", label: "Aprovada" },
  { value: "REVISAO_SOLICITADA", label: "Revisão solicitada" },
  { value: "CANCELADA", label: "Cancelada" },
];

function csvEscape(value: string | number) {
  const s = String(value);
  if (/[",\n;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function baixarCsv(nome: string, linhas: (string | number)[][]) {
  const body = linhas.map((r) => r.map(csvEscape).join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + body], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("CSV exportado.");
}

function isoDia(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function baixarCsvCombinado(data: ComercialRelatoriosData) {
  const linhas: (string | number)[][] = [];
  linhas.push([`Poeira Tecnologia - Relatório Comercial (${data.periodoLabel})`]);
  linhas.push([
    "Período",
    `${new Date(data.inicio).toLocaleDateString("pt-BR")} a ${new Date(data.fim).toLocaleDateString("pt-BR")}`,
  ]);
  linhas.push([]);
  linhas.push(["=== Resumo ==="]);
  linhas.push(["Indicador", "Valor"]);
  linhas.push(["Total de campanhas", data.kpis.total]);
  linhas.push(["Aprovadas", data.kpis.aprovadas]);
  linhas.push(["Em revisão", data.kpis.emRevisao]);
  linhas.push(["Rascunhos", data.kpis.rascunhos]);
  linhas.push(["Canceladas", data.kpis.canceladas]);
  linhas.push(["Assinaturas c/ campanha", data.kpis.assinaturasComCampanha]);
  linhas.push([]);
  linhas.push(["=== Campanhas por status ==="]);
  linhas.push(["Status", "Quantidade"]);
  data.porStatus.forEach((s) => linhas.push([s.nome, s.valor]));
  linhas.push([]);
  linhas.push(["=== Top planos com campanha ==="]);
  linhas.push(["Plano", "Campanhas"]);
  data.topPlanos.forEach((p) => linhas.push([p.nome, p.total]));
  linhas.push([]);
  linhas.push(["=== Timeline diária ==="]);
  linhas.push(["Data", "Criadas", "Aprovadas"]);
  data.timeline.forEach((t) => linhas.push([t.data, t.criadas, t.aprovadas]));
  linhas.push([]);
  linhas.push(["=== Detalhamento de campanhas ==="]);
  linhas.push([
    "Nome",
    "Início",
    "Fim",
    "Status",
    "Alvos",
    "Tipo desconto",
    "Valor desconto",
    "Assinaturas",
  ]);
  data.descontos.forEach((d) =>
    linhas.push([
      d.nome,
      new Date(d.inicioEm).toLocaleDateString("pt-BR"),
      new Date(d.fimEm).toLocaleDateString("pt-BR"),
      d.status,
      d.alvos,
      d.tipoDesconto,
      d.valorDesconto,
      d.assinaturas,
    ]),
  );
  baixarCsv(`plataforma-comercial-relatorio-${isoDia()}.csv`, linhas);
}

async function baixarExcel(data: ComercialRelatoriosData) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();

  const resumo: (string | number)[][] = [
    ["Poeira Tecnologia — Relatório Comercial"],
    ["Período", data.periodoLabel],
    [
      "Datas",
      `${new Date(data.inicio).toLocaleDateString("pt-BR")} — ${new Date(data.fim).toLocaleDateString("pt-BR")}`,
    ],
    [],
    ["Indicador", "Valor"],
    ["Total de campanhas", data.kpis.total],
    ["Aprovadas", data.kpis.aprovadas],
    ["Em revisão", data.kpis.emRevisao],
    ["Rascunhos", data.kpis.rascunhos],
    ["Canceladas", data.kpis.canceladas],
    ["Assinaturas c/ campanha", data.kpis.assinaturasComCampanha],
    [],
    ["Campanhas por status"],
    ["Status", "Quantidade"],
    ...data.porStatus.map(
      (s) => [s.nome, s.valor] as (string | number)[],
    ),
    [],
    ["Top planos com campanha"],
    ["Plano", "Campanhas"],
    ...data.topPlanos.map(
      (p) => [p.nome, p.total] as (string | number)[],
    ),
  ];
  const wsResumo = XLSX.utils.aoa_to_sheet(resumo);
  wsResumo["!cols"] = [{ wch: 32 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsResumo, "Resumo");

  const campanhasHeader = [
    "Nome",
    "Início",
    "Fim",
    "Status",
    "Alvos",
    "Tipo desconto",
    "Valor desconto",
    "Assinaturas",
  ];
  const campanhasRows = data.descontos.map((d) => [
    d.nome,
    new Date(d.inicioEm).toLocaleDateString("pt-BR"),
    new Date(d.fimEm).toLocaleDateString("pt-BR"),
    d.status,
    d.alvos,
    d.tipoDesconto,
    d.valorDesconto,
    d.assinaturas,
  ]);
  const wsCamp = XLSX.utils.aoa_to_sheet([campanhasHeader, ...campanhasRows]);
  wsCamp["!cols"] = [
    { wch: 28 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 40 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsCamp, "Campanhas");

  const usoHeader = ["Data", "Campanhas criadas", "Campanhas aprovadas"];
  const usoRows = data.timeline.map((t) => [t.data, t.criadas, t.aprovadas]);
  const wsUso = XLSX.utils.aoa_to_sheet([usoHeader, ...usoRows]);
  wsUso["!cols"] = [{ wch: 12 }, { wch: 20 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsUso, "Uso diário");

  XLSX.writeFile(wb, `plataforma-comercial-relatorio-${isoDia()}.xlsx`);
  toast.success("Excel exportado.");
}

function SecaoCard({
  title,
  children,
  onExport,
}: {
  title: string;
  children: ReactNode;
  onExport?: () => void;
}) {
  return (
    <section className="comercial-inner-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        {onExport ? (
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border-subtle)] px-3 py-1.5 text-sm font-medium text-muted hover:text-foreground"
          >
            <FileDown className="h-4 w-4" aria-hidden />
            Exportar CSV
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function ComercialRelatorios({ data, planos, filtros }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [periodo, setPeriodo] = useState(filtros.periodo || "30d");
  const [status, setStatus] = useState(filtros.status || "");
  const [alvoId, setAlvoId] = useState(filtros.alvoId || "");
  const [pagina, setPagina] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const PAGE = 8;

  useEffect(() => {
    if (!exportOpen) return;
    function onDocClick(ev: MouseEvent) {
      if (!exportRef.current) return;
      if (!exportRef.current.contains(ev.target as Node)) setExportOpen(false);
    }
    function onEsc(ev: KeyboardEvent) {
      if (ev.key === "Escape") setExportOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [exportOpen]);

  const printHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set("periodo", periodo);
    if (status) params.set("status", status);
    if (alvoId) params.set("alvoId", alvoId);
    return `/comercial/relatorios/print?${params.toString()}`;
  }, [periodo, status, alvoId]);

  const descontosPage = useMemo(() => {
    const start = pagina * PAGE;
    return data.descontos.slice(start, start + PAGE);
  }, [data.descontos, pagina]);

  const totalPaginas = Math.max(1, Math.ceil(data.descontos.length / PAGE));

  function aplicar() {
    const params = new URLSearchParams();
    params.set("periodo", periodo);
    if (status) params.set("status", status);
    if (alvoId) params.set("alvoId", alvoId);
    startTransition(() => {
      router.push(`/comercial/relatorios?${params.toString()}`);
    });
  }

  const pieData = data.porStatus.filter((s) => s.valor > 0);
  const timelineTemDados = data.timeline.some(
    (t) => t.criadas > 0 || t.aprovadas > 0,
  );

  return (
    <section className="comercial-page-card">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted">
            Comercial
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
            Relatórios
          </h1>
          <p className="mt-1.5 text-[15px] text-muted">
            Visão das campanhas no período ({data.periodoLabel}).
          </p>
        </div>
        <div className="relative" ref={exportRef}>
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-card-elevated)] px-3.5 py-2 text-sm font-medium text-foreground shadow-sm transition hover:border-[var(--accent)]/40"
            aria-haspopup="menu"
            aria-expanded={exportOpen}
          >
            <FileDown className="h-4 w-4" aria-hidden />
            Exportar
            <ChevronDown className="h-3.5 w-3.5" aria-hidden />
          </button>
          {exportOpen ? (
            <div
              role="menu"
              className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
            >
              <a
                href={printHref}
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-foreground transition hover:bg-[var(--accent)]/[0.06]"
                onClick={() => setExportOpen(false)}
              >
                <Printer className="h-4 w-4 text-[var(--accent)]" aria-hidden />
                <span>
                  <span className="block font-medium">PDF premium</span>
                  <span className="block text-xs text-muted">
                    Capa, resumo e gráficos
                  </span>
                </span>
              </a>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  baixarCsvCombinado(data);
                  setExportOpen(false);
                }}
                className="flex w-full items-center gap-3 border-t border-border px-4 py-3 text-left text-sm text-foreground transition hover:bg-[var(--accent)]/[0.06]"
              >
                <FileText className="h-4 w-4 text-[var(--accent)]" aria-hidden />
                <span>
                  <span className="block font-medium">CSV completo</span>
                  <span className="block text-xs text-muted">
                    Todas as seções em um arquivo
                  </span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  void baixarExcel(data);
                  setExportOpen(false);
                }}
                className="flex w-full items-center gap-3 border-t border-border px-4 py-3 text-left text-sm text-foreground transition hover:bg-[var(--accent)]/[0.06]"
              >
                <FileSpreadsheet
                  className="h-4 w-4 text-[var(--accent)]"
                  aria-hidden
                />
                <span>
                  <span className="block font-medium">Excel (.xlsx)</span>
                  <span className="block text-xs text-muted">
                    Resumo · Campanhas · Uso diário
                  </span>
                </span>
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <div className="comercial-inner-card mb-5 space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-2">
            {PERIODOS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPeriodo(p.value)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                  periodo === p.value
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--color-border-subtle)] text-muted hover:text-foreground",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            {STATUS_OPTS.map((o) => (
              <option key={o.value || "all"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            value={alvoId}
            onChange={(e) => setAlvoId(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="">Todos os planos</option>
            {planos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={pending}
            onClick={aplicar}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            Filtrar
          </button>
        </div>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            {
              label: "Total",
              value: data.kpis.total,
              Icon: Layers,
              cor: "var(--accent)",
            },
            {
              label: "Aprovadas",
              value: data.kpis.aprovadas,
              Icon: CheckCircle2,
              cor: "var(--success)",
            },
            {
              label: "Em revisão",
              value: data.kpis.emRevisao,
              Icon: Clock,
              cor: "var(--status-aguardando)",
            },
            {
              label: "Rascunhos",
              value: data.kpis.rascunhos,
              Icon: FileEdit,
              cor: "var(--muted)",
            },
            {
              label: "Canceladas",
              value: data.kpis.canceladas,
              Icon: XCircle,
              cor: "var(--error)",
            },
            {
              label: "Assinaturas c/ campanha",
              value: data.kpis.assinaturasComCampanha,
              Icon: Zap,
              cor: "var(--accent)",
            },
          ] as const
        ).map((k) => (
          <div key={k.label} className="comercial-inner-card p-4">
            <div className="mb-2 flex items-center gap-2">
              <span
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
                style={{
                  background: `color-mix(in srgb, ${k.cor} 12%, transparent)`,
                  color: k.cor,
                }}
                aria-hidden
              >
                <k.Icon className="h-3.5 w-3.5" />
              </span>
              <p className="text-[11px] font-medium uppercase tracking-widest text-muted">
                {k.label}
              </p>
            </div>
            <p className="font-display text-2xl font-semibold tabular-nums text-foreground">
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {data.kpis.total === 0 ? (
        <div className="comercial-inner-card p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)]">
            <BarChart3 className="h-6 w-6" aria-hidden />
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-foreground">
            Nenhuma campanha neste período
          </h2>
          <p className="mt-1.5 text-[15px] text-muted">
            Ajuste os filtros ou crie uma nova campanha.
          </p>
          <Link
            href="/comercial/campanhas/nova"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Nova campanha
          </Link>
        </div>
      ) : (
      <>
      <div className="grid gap-4 lg:grid-cols-2">
        <SecaoCard
          title="Campanhas por status"
          onExport={() =>
            baixarCsv("campanhas-por-status.csv", [
              ["Status", "Quantidade"],
              ...data.porStatus.map((s) => [s.nome, s.valor]),
            ])
          }
        >
          <div className="h-64">
            {pieData.length === 0 ? (
              <p className="py-16 text-center text-[15px] text-muted">
                Sem dados no período.
              </p>
            ) : pieData.length === 1 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <span
                  className="inline-flex h-12 w-12 items-center justify-center rounded-2xl"
                  style={{
                    background: `color-mix(in srgb, ${pieData[0].cor} 14%, transparent)`,
                    color: pieData[0].cor,
                  }}
                  aria-hidden
                >
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <p className="text-[13px] uppercase tracking-widest text-muted">
                  {pieData[0].nome}
                </p>
                <p className="font-display text-4xl font-semibold tabular-nums text-foreground">
                  {pieData[0].valor}
                </p>
                <p className="text-[13px] text-muted">
                  {pieData[0].valor === 1 ? "campanha" : "campanhas"} · única
                  categoria no período
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="valor"
                    nameKey="nome"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={(props) => {
                      const nome = String(
                        (props as { nome?: string }).nome ?? props.name ?? "",
                      );
                      const valor = Number(
                        (props as { valor?: number }).valor ?? props.value ?? 0,
                      );
                      return `${nome}: ${valor}`;
                    }}
                  >
                    {pieData.map((s) => (
                      <Cell key={s.status} fill={s.cor} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </SecaoCard>

        <SecaoCard
          title="Top planos com campanha"
          onExport={() =>
            baixarCsv("top-planos-campanha.csv", [
              ["Plano", "Campanhas"],
              ...data.topPlanos.map((p) => [p.nome, p.total]),
            ])
          }
        >
          <div className="h-64">
            {data.topPlanos.length === 0 ? (
              <p className="py-16 text-center text-[15px] text-muted">
                Sem dados no período.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.topPlanos}
                  layout="vertical"
                  margin={{ left: 16, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="nome"
                    width={80}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="total"
                    fill="var(--accent)"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </SecaoCard>
      </div>

      <SecaoCard
        title="Timeline criação vs aprovação"
        onExport={() =>
          baixarCsv("timeline-campanhas.csv", [
            ["Data", "Criadas", "Aprovadas"],
            ...data.timeline.map((t) => [t.data, t.criadas, t.aprovadas]),
          ])
        }
      >
        <div className="h-72">
          {timelineTemDados ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.timeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="data" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="criadas"
                  name="Criadas"
                  stroke="var(--accent)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="aprovadas"
                  name="Aprovadas"
                  stroke="var(--success)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="flex h-full items-center justify-center text-[15px] text-muted">
              Sem eventos suficientes para desenhar a linha do tempo.
            </p>
          )}
        </div>
      </SecaoCard>

      <SecaoCard
        title="Descontos concedidos por campanha"
        onExport={() =>
          baixarCsv("descontos-campanhas.csv", [
            [
              "Nome",
              "Início",
              "Fim",
              "Status",
              "Alvos",
              "Tipo",
              "Valor",
              "Assinaturas",
            ],
            ...data.descontos.map((d) => [
              d.nome,
              new Date(d.inicioEm).toLocaleDateString("pt-BR"),
              new Date(d.fimEm).toLocaleDateString("pt-BR"),
              d.status,
              d.alvos,
              d.tipoDesconto,
              d.valorDesconto,
              d.assinaturas,
            ]),
          ])
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[15px]">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted">
                <th className="pb-2 pr-3 font-medium">Campanha</th>
                <th className="pb-2 pr-3 font-medium">Período</th>
                <th className="pb-2 pr-3 font-medium">Alvos</th>
                <th className="pb-2 pr-3 font-medium">Status</th>
                <th className="pb-2 font-medium tabular-nums">Usos</th>
              </tr>
            </thead>
            <tbody>
              {descontosPage.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-muted"
                  >
                    Nenhuma campanha no filtro.
                  </td>
                </tr>
              ) : (
                descontosPage.map((d) => (
                  <tr key={d.id} className="border-b border-border/60">
                    <td className="py-3 pr-3 font-medium text-foreground">
                      {d.nome}
                    </td>
                    <td className="py-3 pr-3 tabular-nums text-muted">
                      {new Date(d.inicioEm).toLocaleDateString("pt-BR")} —{" "}
                      {new Date(d.fimEm).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="max-w-[220px] truncate py-3 pr-3 text-muted">
                      {d.alvos}
                    </td>
                    <td className="py-3 pr-3 text-muted">{d.status}</td>
                    <td className="py-3 font-semibold tabular-nums text-foreground">
                      {d.assinaturas}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {totalPaginas > 1 ? (
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={pagina === 0}
              onClick={() => setPagina((p) => Math.max(0, p - 1))}
              className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-40"
            >
              Anterior
            </button>
            <span className="text-sm tabular-nums text-muted">
              {pagina + 1}/{totalPaginas}
            </span>
            <button
              type="button"
              disabled={pagina >= totalPaginas - 1}
              onClick={() =>
                setPagina((p) => Math.min(totalPaginas - 1, p + 1))
              }
              className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-40"
            >
              Próxima
            </button>
          </div>
        ) : null}
      </SecaoCard>
      </>
      )}
    </section>
  );
}
