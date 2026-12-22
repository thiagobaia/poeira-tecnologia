"use client";

import { PremiumPagination } from "@/components/ui/premium-pagination";
import { cn } from "@/lib/cn";
import { formatarData, formatarMoeda } from "@/lib/format";
import { Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";

type Detalhes = {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  pixChave: string | null;
  pixTipo: string | null;
  nivel: number;
  status: string;
  codigoIndicacao: string;
  linkIndicacao: string | null;
  totalCadastros: number;
  totalClientesAtivos: number;
  totalComissaoPaga: string;
  totalComissaoPendente: string;
  totalComissaoDisponivel: string;
  criadoEm: string;
  indicacoes: Array<{
    id: string;
    nome: string;
    email: string;
    status: string;
    criadoEm: string;
  }>;
  saques: Array<{
    id: string;
    valorSolicitado: string;
    valorLiquido: string;
    status: string;
    pixChave: string;
    pixTipo: string;
    solicitadoEm: string;
    pagoEm: string | null;
  }>;
  comissoes: Array<{
    id: string;
    tipoOrigem: string;
    origemId: string | null;
    valorPago: string;
    valorComissao: string;
    percentualComissao: string;
    status: string;
    mesReferencia: number;
    anoReferencia: number;
    criadoEm: string;
    pagoEm: string | null;
    contaNome: string;
    contaEmail: string;
  }>;
};

type AbaDrawer = "dados" | "indicacoes" | "saques" | "comissoes";

const PAGE = 10;

export function AdminAfiliadosDrawer({
  afiliadoId,
  onFechar,
}: {
  afiliadoId: string;
  onFechar: () => void;
}) {
  const [carregando, setCarregando] = useState(true);
  const [detalhes, setDetalhes] = useState<Detalhes | null>(null);
  const [aba, setAba] = useState<AbaDrawer>("dados");
  const [pageIndicacoes, setPageIndicacoes] = useState(1);
  const [pageSaques, setPageSaques] = useState(1);
  const [pageComissoes, setPageComissoes] = useState(1);
  const [filtroTipoComissao, setFiltroTipoComissao] = useState<string>("todos");

  useEffect(() => {
    let cancel = false;
    setCarregando(true);
    fetch(`/api/admin/afiliados/detalhes?id=${afiliadoId}`)
      .then((r) => r.json())
      .then((data: { afiliado?: Detalhes }) => {
        if (!cancel) setDetalhes(data.afiliado ?? null);
      })
      .finally(() => {
        if (!cancel) setCarregando(false);
      });
    return () => {
      cancel = true;
    };
  }, [afiliadoId]);

  useEffect(() => {
    function onEscape(e: KeyboardEvent) {
      if (e.key === "Escape") onFechar();
    }
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [onFechar]);

  const comissoesFiltradas = detalhes
    ? filtroTipoComissao === "todos"
      ? detalhes.comissoes
      : detalhes.comissoes.filter((c) => c.tipoOrigem === filtroTipoComissao)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      onClick={onFechar}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-widest text-muted">
              Afiliado
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-foreground">
              {detalhes?.nome ?? "Carregando…"}
            </h2>
            {detalhes ? (
              <p className="text-sm text-muted">
                {detalhes.email} · {detalhes.codigoIndicacao}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="rounded-full p-2 text-muted transition hover:bg-foreground/5 hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {carregando ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted" />
          </div>
        ) : !detalhes ? (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted">
            Não foi possível carregar os detalhes.
          </div>
        ) : (
          <>
            <nav className="flex flex-wrap gap-1 border-b border-border px-5">
              {(
                [
                  { id: "dados", label: "Dados" },
                  {
                    id: "indicacoes",
                    label: `Indicações (${detalhes.indicacoes.length})`,
                  },
                  {
                    id: "saques",
                    label: `Saques (${detalhes.saques.length})`,
                  },
                  {
                    id: "comissoes",
                    label: `Comissões (${detalhes.comissoes.length})`,
                  },
                ] as Array<{ id: AbaDrawer; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAba(t.id)}
                  className={cn(
                    "border-b-2 px-3 py-2.5 text-sm font-medium transition",
                    aba === t.id
                      ? "border-[#1F5C3F] text-[#1F5C3F]"
                      : "border-transparent text-muted hover:text-foreground",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </nav>

            <div className="flex-1 overflow-y-auto p-5">
              {aba === "dados" ? (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Info label="Nome" valor={detalhes.nome} />
                    <Info label="E-mail" valor={detalhes.email} />
                    <Info label="Telefone" valor={detalhes.telefone ?? "—"} />
                    <Info
                      label="PIX"
                      valor={
                        detalhes.pixChave
                          ? `${detalhes.pixTipo}: ${detalhes.pixChave}`
                          : "—"
                      }
                    />
                    <Info
                      label="Nível"
                      valor={`Nível ${detalhes.nivel}`}
                    />
                    <Info label="Status" valor={detalhes.status} />
                    <Info
                      label="Código de indicação"
                      valor={detalhes.codigoIndicacao}
                    />
                    <Info
                      label="Link de indicação"
                      valor={detalhes.linkIndicacao ?? "—"}
                    />
                    <Info
                      label="Cadastrado em"
                      valor={formatarData(detalhes.criadoEm)}
                    />
                    <Info
                      label="Indicações"
                      valor={`${detalhes.totalClientesAtivos} ativas · ${detalhes.totalCadastros} total`}
                    />
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <ValorCard
                      label="Disponível"
                      valor={formatarMoeda(detalhes.totalComissaoDisponivel)}
                      tone="success"
                    />
                    <ValorCard
                      label="Pendente"
                      valor={formatarMoeda(detalhes.totalComissaoPendente)}
                      tone="warn"
                    />
                    <ValorCard
                      label="Pago"
                      valor={formatarMoeda(detalhes.totalComissaoPaga)}
                    />
                  </div>
                </div>
              ) : null}

              {aba === "indicacoes" ? (
                <PaginatedTable
                  items={detalhes.indicacoes}
                  page={pageIndicacoes}
                  onPage={setPageIndicacoes}
                  vazio="Nenhuma indicação ainda."
                  headers={["Cliente", "Status", "Criado em"]}
                  render={(i) => (
                    <>
                      <td className="px-3 py-2.5">
                        <p className="font-medium">{i.nome}</p>
                        <p className="text-xs text-muted">{i.email}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={i.status} />
                      </td>
                      <td className="px-3 py-2.5 text-muted">
                        {formatarData(i.criadoEm)}
                      </td>
                    </>
                  )}
                  rowKey={(i) => i.id}
                />
              ) : null}

              {aba === "saques" ? (
                <PaginatedTable
                  items={detalhes.saques}
                  page={pageSaques}
                  onPage={setPageSaques}
                  vazio="Nenhum saque registrado."
                  headers={["Data", "Valor", "PIX", "Status"]}
                  render={(s) => (
                    <>
                      <td className="px-3 py-2.5 text-muted">
                        {formatarData(s.solicitadoEm)}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold">
                          {formatarMoeda(s.valorLiquido)}
                        </p>
                        <p className="text-xs text-muted">
                          Solicitado {formatarMoeda(s.valorSolicitado)}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-xs font-mono">
                        {s.pixTipo}: {s.pixChave}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={s.status} />
                      </td>
                    </>
                  )}
                  rowKey={(s) => s.id}
                />
              ) : null}

              {aba === "comissoes" ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs text-muted">Filtrar por tipo:</label>
                    <select
                      value={filtroTipoComissao}
                      onChange={(e) => {
                        setFiltroTipoComissao(e.target.value);
                        setPageComissoes(1);
                      }}
                      className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm"
                    >
                      <option value="todos">Todos</option>
                      <option value="NICHO">Plano</option>
                      <option value="FERRAMENTA">Ferramenta</option>
                      <option value="SERVICO">Serviço</option>
                    </select>
                  </div>
                  <PaginatedTable
                    items={comissoesFiltradas}
                    page={pageComissoes}
                    onPage={setPageComissoes}
                    vazio="Nenhuma comissão nessa origem."
                    headers={["Origem", "Cliente", "Comissão", "Status"]}
                    render={(c) => (
                      <>
                        <td className="px-3 py-2.5">
                          <span className="rounded-full bg-foreground/[0.06] px-2 py-0.5 text-xs font-medium">
                            {c.tipoOrigem === "NICHO"
                              ? "Plano"
                              : c.tipoOrigem === "FERRAMENTA"
                                ? "Ferramenta"
                                : "Serviço"}
                          </span>
                          <p className="mt-1 text-xs text-muted">
                            {formatarData(c.criadoEm)}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="text-sm">{c.contaNome}</p>
                          <p className="text-xs text-muted">
                            {c.contaEmail}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-emerald-600">
                            {formatarMoeda(c.valorComissao)}
                          </p>
                          <p className="text-xs text-muted">
                            {c.percentualComissao}% de{" "}
                            {formatarMoeda(c.valorPago)}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={c.status} />
                        </td>
                      </>
                    )}
                    rowKey={(c) => c.id}
                  />
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Info({ label, valor }: { label: string; valor: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-widest text-muted">{label}</p>
      <p className="mt-0.5 text-sm text-foreground">{valor}</p>
    </div>
  );
}

function ValorCard({
  label,
  valor,
  tone = "default",
}: {
  label: string;
  valor: string;
  tone?: "success" | "warn" | "default";
}) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <p className="text-xs uppercase tracking-widest text-muted">{label}</p>
      <p
        className={cn(
          "mt-1 font-display text-xl font-bold",
          tone === "success"
            ? "text-emerald-600"
            : tone === "warn"
              ? "text-amber-600"
              : "text-foreground",
        )}
      >
        {valor}
      </p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cores: Record<string, string> = {
    ATIVO: "bg-emerald-500/10 text-emerald-600",
    TRIAL: "bg-amber-500/10 text-amber-700",
    CANCELADO: "bg-red-500/10 text-red-600",
    VENCIDO: "bg-red-500/10 text-red-600",
    PENDENTE: "bg-amber-500/10 text-amber-700",
    BLOQUEADO: "bg-red-500/10 text-red-600",
    SOLICITADO: "bg-amber-500/10 text-amber-700",
    PAGO: "bg-emerald-500/10 text-emerald-600",
    PAGA: "bg-emerald-500/10 text-emerald-600",
    RECUSADO: "bg-red-500/10 text-red-600",
    APROVADO: "bg-emerald-500/10 text-emerald-600",
  };
  const cor = cores[status] ?? "bg-foreground/[0.06] text-foreground";
  return (
    <span
      className={cn(
        "inline-block rounded-full px-2 py-0.5 text-xs font-semibold",
        cor,
      )}
    >
      {status}
    </span>
  );
}

function PaginatedTable<T>({
  items,
  page,
  onPage,
  headers,
  render,
  rowKey,
  vazio,
}: {
  items: T[];
  page: number;
  onPage: (p: number) => void;
  headers: string[];
  render: (item: T) => React.ReactNode;
  rowKey: (item: T) => string;
  vazio: string;
}) {
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE));
  const start = (page - 1) * PAGE;
  const slice = items.slice(start, start + PAGE);
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-border p-8 text-center text-sm text-muted">
        {vazio}
      </p>
    );
  }
  return (
    <div className="rounded-lg border border-border">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-wider text-muted">
              {headers.map((h) => (
                <th key={h} className="px-3 py-2.5 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((item) => (
              <tr key={rowKey(item)} className="border-b border-border/70">
                {render(item)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 ? (
        <div className="border-t border-border p-2">
          <PremiumPagination
            page={page}
            totalPages={totalPages}
            totalItems={items.length}
            onPrevious={() => onPage(Math.max(1, page - 1))}
            onNext={() => onPage(Math.min(totalPages, page + 1))}
          />
        </div>
      ) : null}
    </div>
  );
}
