"use client";

import { AdminCard } from "@/components/admin/admin-page-shell";
import {
  PremiumPagination,
  usePremiumPagination,
} from "@/components/ui/premium-pagination";
import {
  DOMINIO_STATUS_META,
  NICHO_DOMINIO_META,
  labelStatusDominio,
  normalizarStatusUi,
} from "@/lib/dominio-status";
import { FALLBACK_ORIGIN } from "@/lib/dominio-proprio";
import { cn } from "@/lib/cn";
import {
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";

import { toast } from "sonner";

type DominioAdmin = {
  id: string;
  dominio: string;
  status: string;
  origem: string;
  erroMsg: string | null;
  criadoEm: string;
  conectadoEm: string | null;
  dnsVerificadoEm: string | null;
  dns: {
    resumo: string;
    codigo: string;
    apontaParaPlataforma: boolean;
    a: string[];
    cname: string[];
    esperado: { cname: string; ip: string | null };
  } | null;
  forcadoAtivo: boolean;
  cloudflareHostnameId: string | null;
  instrucoes: {
    registros: Array<{ tipo: string; nome: string; valor: string; rotulo: string }>;
  };
  unidades: Array<{ id: string; nome: string; nicho: string; slug: string | null }>;
  conta: {
    id: string;
    nome: string;
    email: string;
    status: string;
    nicho: string;
    plano: string;
  };
};

type Resumo = {
  total: number;
  ativos: number;
  pendentes: number;
  erros: number;
  desconectados: number;
};

type LogItem = {
  id: string;
  de: string | null;
  para: string;
  origem: string;
  mensagem: string | null;
  criadoEm: string;
};

function BadgeStatus({ status }: { status: string }) {
  const ui = normalizarStatusUi(status);
  const meta = DOMINIO_STATUS_META[ui];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ background: meta.bg, color: meta.cor }}
    >
      {meta.label}
    </span>
  );
}

function copiar(texto: string) {
  void navigator.clipboard.writeText(texto);
  toast.success("Copiado");
}

export function AdminDominiosShell() {
  const [dominios, setDominios] = useState<DominioAdmin[]>([]);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [previas, setPrevias] = useState<
    { slug: string; previaId: string | null; status: string | null; expiraEm: string | null }[]
  >([]);
  const [cloudflareUrl, setCloudflareUrl] = useState("https://dash.cloudflare.com/");
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("todos");
  const [nicho, setNicho] = useState("todos");
  const [carregando, setCarregando] = useState(true);
  const [verificandoTodos, setVerificandoTodos] = useState(false);
  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const params = new URLSearchParams();
    if (busca) params.set("busca", busca);
    if (status) params.set("status", status);
    if (nicho) params.set("nicho", nicho);
    const res = await fetch(`/api/admin/dominios?${params.toString()}`);
    const data = (await res.json()) as {
      dominios?: DominioAdmin[];
      resumo?: Resumo;
      previas?: { slug: string; previaId: string | null; status: string | null; expiraEm: string | null }[];
      cloudflareUrl?: string;
      error?: string;
    };
    if (!res.ok) {
      toast.error(data.error ?? "Erro ao carregar.");
      return;
    }
    setDominios(data.dominios ?? []);
    setResumo(data.resumo ?? null);
    setPrevias(data.previas ?? []);
    if (data.cloudflareUrl) setCloudflareUrl(data.cloudflareUrl);
  }, [busca, status, nicho]);

  useEffect(() => {
    setCarregando(true);
    void carregar().finally(() => setCarregando(false));
  }, [carregar]);

  async function verificar(id: string) {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/dominios/verificar-dns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dominioCustomId: id }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Falha na verificação.");
        return;
      }
      toast.success("DNS atualizado.");
      await carregar();
    } finally {
      setBusyId(null);
    }
  }

  async function verificarTodos() {
    setVerificandoTodos(true);
    try {
      const res = await fetch("/api/admin/dominios/verificar-dns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ todos: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Falha no lote.");
        return;
      }
      toast.success(
        `${data.verificados ?? 0} verificados · ${data.mudaram ?? 0} mudaram de status`,
      );
      await carregar();
    } finally {
      setVerificandoTodos(false);
    }
  }

  async function acao(id: string, tipo: string) {
    if (tipo === "desconectar" && !window.confirm("Desconectar este domínio?")) {
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/dominios/acao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dominioCustomId: id, acao: tipo }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Falha na ação.");
        return;
      }
      if (tipo === "logs") {
        setLogs(data.logs ?? []);
      } else {
        toast.success("Ação concluída.");
        await carregar();
      }
    } finally {
      setBusyId(null);
    }
  }

  const cards = useMemo(
    () => [
      { label: "Total", valor: resumo?.total ?? 0 },
      { label: "Ativos", valor: resumo?.ativos ?? 0 },
      { label: "Pendentes", valor: resumo?.pendentes ?? 0 },
      { label: "Erro DNS", valor: resumo?.erros ?? 0, destaque: (resumo?.erros ?? 0) > 0 },
    ],
    [resumo],
  );

  const pagination = usePremiumPagination(dominios, 20);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((c) => (
          <AdminCard key={c.label} static className="rounded-[22px] p-5">
            <p className="text-sm font-medium text-muted">{c.label}</p>
            <p
              className={cn(
                "mt-3 font-display text-3xl font-bold",
                c.destaque ? "text-red-500" : "text-foreground",
              )}
            >
              {c.valor}
            </p>
          </AdminCard>
        ))}
      </div>

      <AdminCard static className="rounded-[22px] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar domínio, e-mail ou unidade"
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="todos">Todos os status</option>
            <option value="ATIVO">Ativo</option>
            <option value="PENDENTE">Pendente</option>
            <option value="PROPAGANDO">Propagando</option>
            <option value="ERRO_DNS">Erro DNS</option>
            <option value="DESCONECTADO">Desconectado</option>
          </select>
          <select
            value={nicho}
            onChange={(e) => setNicho(e.target.value)}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="todos">Todos os nichos</option>
            <option value="BARBEARIA">Barbearia</option>

            <option value="PETSHOP">Pet shop</option>
            <option value="ESTETICA">Estética</option>
          </select>
          <button
            type="button"
            onClick={() => void verificarTodos()}
            disabled={verificandoTodos}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {verificandoTodos ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Verificar todos
          </button>
        </div>
      </AdminCard>

      <AdminCard static className="overflow-hidden rounded-[22px] p-0">
        {carregando ? (
          <div className="flex items-center gap-2 px-5 py-8 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando…
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th className="px-4 py-3 font-medium">Domínio</th>
                  <th className="px-4 py-3 font-medium">Conta</th>
                  <th className="px-4 py-3 font-medium">Unidade</th>
                  <th className="px-4 py-3 font-medium">Nicho</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">DNS real</th>
                  <th className="px-4 py-3 font-medium">Conectado</th>
                  <th className="px-4 py-3 font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {pagination.paginatedItems.map((d) => {
                  const unidade = d.unidades[0];
                  const aberto = expandidoId === d.id;
                  return (
                    <Fragment key={d.id}>
                      <tr className="border-b border-border/70">
                        <td className="px-4 py-3 font-mono text-[13px]">{d.dominio}</td>
                        <td className="px-4 py-3">
                          <p>{d.conta.nome}</p>
                          <p className="text-xs text-muted">{d.conta.email}</p>
                        </td>
                        <td className="px-4 py-3">{unidade?.nome ?? "—"}</td>
                        <td className="px-4 py-3">
                          {NICHO_DOMINIO_META[unidade?.nicho ?? d.conta.nicho]?.label ??
                            d.conta.nicho}
                        </td>
                        <td className="px-4 py-3">
                          <BadgeStatus status={d.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-muted">
                          {d.dns?.resumo ?? "Ainda não checado"}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted">
                          {d.conectadoEm
                            ? new Date(d.conectadoEm).toLocaleDateString("pt-BR")
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            <button
                              type="button"
                              onClick={() => void verificar(d.id)}
                              disabled={busyId === d.id}
                              className="rounded-md border border-border px-2 py-1 text-xs"
                            >
                              Verificar
                            </button>
                            <button
                              type="button"
                              onClick={() => void acao(d.id, "forcar_ativo")}
                              className="rounded-md border border-border px-2 py-1 text-xs"
                            >
                              Forçar ativo
                            </button>
                            {d.status === "DESCONECTADO" ? (
                              <button
                                type="button"
                                onClick={() => void acao(d.id, "reconectar")}
                                className="rounded-md border border-border px-2 py-1 text-xs"
                              >
                                Reconectar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void acao(d.id, "desconectar")}
                                className="rounded-md border border-border px-2 py-1 text-xs"
                              >
                                Desconectar
                              </button>
                            )}
                            <a
                              href={cloudflareUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
                            >
                              Cloudflare <ExternalLink className="h-3 w-3" />
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                const texto = (d.instrucoes.registros ?? [])
                                  .map(
                                    (r) =>
                                      `${r.tipo} ${r.nome} → ${r.valor}`,
                                  )
                                  .join("\n");
                                copiar(texto || `CNAME ${d.dominio} → ${FALLBACK_ORIGIN}`);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
                            >
                              <Copy className="h-3 w-3" /> DNS
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setExpandidoId(aberto ? null : d.id);
                                if (!aberto) void acao(d.id, "logs");
                              }}
                              className="rounded-md border border-border px-2 py-1 text-xs"
                            >
                              <ChevronDown
                                className={cn("h-3 w-3", aberto && "rotate-180")}
                              />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {aberto ? (
                        <tr key={`${d.id}-diag`} className="bg-background/50">
                          <td colSpan={8} className="px-5 py-4">
                            <div className="grid gap-3 md:grid-cols-2">
                              <div>
                                <p className="text-xs font-medium uppercase tracking-widest text-muted">
                                  Conta
                                </p>
                                <p className="mt-1 text-sm">
                                  {d.conta.nome} · {d.conta.email}
                                </p>
                                <p className="text-xs text-muted">
                                  Plano {d.conta.plano} · {d.conta.status}
                                </p>
                                <p className="mt-2 text-xs text-muted">
                                  Subdomínio: {unidade?.slug ?? "—"}.plataforma.com.br
                                </p>
                                <p className="text-xs text-muted">
                                  Esperado: {d.dns?.esperado.cname ?? FALLBACK_ORIGIN}
                                  {d.dns?.esperado.ip ? ` / ${d.dns.esperado.ip}` : ""}
                                </p>
                                <p className="text-xs text-muted">
                                  Resolvido:{" "}
                                  {(d.dns?.cname ?? []).join(", ") ||
                                    (d.dns?.a ?? []).join(", ") ||
                                    "—"}
                                </p>
                              </div>
                              <div>
                                <p className="text-xs font-medium uppercase tracking-widest text-muted">
                                  Histórico
                                </p>
                                <ul className="mt-1 space-y-1 text-xs text-muted">
                                  {logs.length === 0 ? (
                                    <li>Sem eventos ainda.</li>
                                  ) : (
                                    logs.map((l) => (
                                      <li key={l.id}>
                                        {new Date(l.criadoEm).toLocaleString("pt-BR")}{" "}
                                        · {l.de ?? "—"} → {labelStatusDominio(l.para)}{" "}
                                        ({l.origem})
                                      </li>
                                    ))
                                  )}
                                </ul>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {dominios.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="font-semibold text-foreground">Nenhum domínio próprio ainda</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted">Quando um cliente ligar o endereço dele (ex.: barbeariadoze.com.br), ele aparece aqui com o estado do DNS e do certificado.</p>
              </div>

            ) : null}
          </div>
        )}
        {pagination.hasPagination ? (
          <div className="border-t border-border p-3">
            <PremiumPagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              onPrevious={pagination.goToPrevious}
              onNext={pagination.goToNext}
            />
          </div>
        ) : null}
      </AdminCard>

      {previas.length > 0 ? (
        <AdminCard static>
          <p className="text-xs uppercase tracking-widest text-muted">
            Subdomínios de prévia (sem conta) · {previas.length}
          </p>
          <ul className="mt-3 divide-y divide-border text-sm">
            {previas.map((p) => (
              <li key={p.slug} className="flex flex-wrap items-center gap-2 py-2">
                <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold text-muted">
                  Prévia
                </span>
                <span className="font-mono">{p.slug}</span>
                {p.status ? <span className="text-xs text-muted">{p.status}</span> : null}
                {p.expiraEm ? (
                  <span className="text-xs text-muted">
                    expira {new Date(p.expiraEm).toLocaleDateString("pt-BR")}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </AdminCard>
      ) : null}
    </div>
  );
}
