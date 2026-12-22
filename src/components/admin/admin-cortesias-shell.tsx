"use client";

import { AdminCard } from "@/components/admin/admin-page-shell";
import { cn } from "@/lib/cn";
import { formatarData, formatarDataHora } from "@/lib/format";
import { ChevronDown, Loader2, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type TipoCortesia = "PLANO" | "PACOTE" | "FERRAMENTA" | "SERVICO";

const TIPO_LABEL: Record<TipoCortesia, string> = {
  PLANO: "Plano",
  PACOTE: "Pacote",
  FERRAMENTA: "Ferramenta",
  SERVICO: "Serviço",
};

const TIPO_HINT: Record<TipoCortesia, string> = {
  PLANO: "Adia a próxima cobrança do plano da Poeira Tecnologia (sem gerar receita).",
  PACOTE: "Libera um pacote da vitrine (temas, paletas, unidades) sem cobrança.",
  FERRAMENTA: "Concede acesso vitalício a uma ferramenta com valor R$ 0.",
  SERVICO: "Cria um contrato de serviço isentado (valor R$ 0).",
};

type ItemCatalogo = {
  id: string;
  nome: string;
  descricao?: string | null;
  preco: number | null;
};

type ResultadoBuscaConta = {
  accountId: string;
  nome: string;
  email: string;
  telefone: string | null;
  status: string;
  subscriptionId: string | null;
  planId: string | null;
  planoNome: string | null;
  proximaCobranca: string | null;
  cortesiaAte: string | null;
};

type HistoricoItem = {
  id: string;
  tipo: TipoCortesia;
  meses: number;
  motivo: string | null;
  criadoEm: string;
  proximaCobrancaNova: string | null;
  clienteNome: string;
  clienteEmail: string;
  itemNome: string;
  aplicadoPorNome: string;
  aplicadoPorEmail: string;
  valorIsentado: number | null;
};

type AdminCortesiasShellProps = {
  historico: HistoricoItem[];
};

const DURACOES: { meses: number; label: string }[] = [
  { meses: 1, label: "1 mês" },
  { meses: 3, label: "3 meses" },
  { meses: 6, label: "6 meses" },
  { meses: 12, label: "1 ano" },
  { meses: 999, label: "Permanente" },
];

export function AdminCortesiasShell({ historico }: AdminCortesiasShellProps) {
  const [drawerAberto, setDrawerAberto] = useState(false);
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-foreground">Histórico</h2>
          <p className="mt-1 text-[15px] text-muted">
            Auditoria completa por tipo. Nenhuma cortesia gera receita —
            planos adiam cobrança e pacotes/ferramentas/serviços vão com valor R$ 0.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDrawerAberto(true)}
          className="rounded-xl bg-accent px-5 py-2.5 text-[15px] font-semibold text-white hover:bg-accent-hover"
        >
          Dar cortesia
        </button>
      </div>

      <HistoricoCortesiasAccordion historico={historico} />

      {drawerAberto ? (
        <NovaCortesiaDrawer
          onClose={() => setDrawerAberto(false)}
          onSuccess={() => {
            setDrawerAberto(false);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function NovaCortesiaDrawer({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [tipo, setTipo] = useState<TipoCortesia>("PLANO");
  const [itemSelecionado, setItemSelecionado] = useState<ItemCatalogo | null>(
    null,
  );
  const [quantidade, setQuantidade] = useState(1);
  const [contaSelecionada, setContaSelecionada] =
    useState<ResultadoBuscaConta | null>(null);
  const [meses, setMeses] = useState(1);
  const [motivo, setMotivo] = useState("");
  const [processando, setProcessando] = useState(false);

  useEffect(() => {
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [onClose]);

  function trocarTipo(novo: TipoCortesia) {
    setTipo(novo);
    setItemSelecionado(null);
    setContaSelecionada(null);
  }

  function podeAplicar(): boolean {
    if (processando) return false;
    if (motivo.trim().length < 3) return false;
    if (tipo === "PLANO") {
      if (!itemSelecionado || !contaSelecionada?.subscriptionId) return false;
      if (contaSelecionada.planId && contaSelecionada.planId !== itemSelecionado.id) {
        return false;
      }
      return true;
    }
    return Boolean(itemSelecionado && contaSelecionada);
  }

  async function aplicar() {
    if (!podeAplicar()) return;
    setProcessando(true);
    try {
      const payload: Record<string, unknown> = {
        tipo,
        motivo: motivo.trim(),
      };
      if (tipo === "PLANO") {
        payload.subscriptionId = contaSelecionada?.subscriptionId;
        payload.accountId = contaSelecionada?.accountId;
        payload.itemId = itemSelecionado?.id;
        payload.meses = meses;
      } else {
        payload.accountId = contaSelecionada?.accountId;
        payload.itemId = itemSelecionado?.id;
        if (tipo === "PACOTE") payload.quantidade = quantidade;
      }
      const res = await fetch("/api/admin/cortesias/aplicar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível aplicar a cortesia.");
        return;
      }
      toast.success(data.message ?? "Cortesia aplicada.");
      onSuccess();
    } catch {
      toast.error("Erro de conexão.");
    } finally {
      setProcessando(false);
    }
  }

  const labelBotao = (() => {
    if (processando) return "Aplicando…";
    if (tipo === "PLANO") {
      const dur = DURACOES.find((d) => d.meses === meses)?.label ?? `${meses} meses`;
      return `Aplicar cortesia (${dur})`;
    }
    return `Aplicar cortesia de ${TIPO_LABEL[tipo].toLowerCase()}`;
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-end bg-black/60"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-labelledby="nova-cortesia-title"
        className="flex h-full w-full max-w-lg flex-col border-l border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <h3
            id="nova-cortesia-title"
            className="font-semibold text-foreground"
          >
            Nova cortesia
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-full p-1 text-muted hover:bg-foreground/10 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <section>
            <p className="text-[15px] font-medium text-foreground">
              1. Tipo de cortesia
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
              {(Object.keys(TIPO_LABEL) as TipoCortesia[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => trocarTipo(t)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-sm font-medium",
                    tipo === t
                      ? "border-[#1F5C3F] bg-[#1F5C3F]/10 text-[#1F5C3F]"
                      : "border-border text-muted hover:text-foreground",
                  )}
                >
                  {TIPO_LABEL[t]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">{TIPO_HINT[tipo]}</p>
          </section>

          <section>
              <p className="text-[15px] font-medium text-foreground">
                2.{" "}
                {tipo === "PLANO"
                  ? "Plano"
                  : tipo === "PACOTE"
                    ? "Pacote"
                    : tipo === "FERRAMENTA"
                      ? "Ferramenta"
                      : "Serviço"}
              </p>
              <ItemPicker
                tipo={tipo}
                selecionado={itemSelecionado}
                onSelecionar={setItemSelecionado}
              />
              {tipo === "PACOTE" && itemSelecionado ? (
                <label className="mt-3 block text-sm text-muted">
                  Quantidade
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={quantidade}
                    onChange={(e) =>
                      setQuantidade(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="mt-1 w-24 rounded-lg border border-border bg-background px-3 py-2 text-[15px] text-foreground outline-none focus:border-accent/40"
                  />
                </label>
              ) : null}
          </section>

          <section>
            <p className="text-[15px] font-medium text-foreground">
              3. Cliente
            </p>
            <ContaPicker
              tipo={tipo}
              planIdSelecionado={
                tipo === "PLANO" ? (itemSelecionado?.id ?? null) : null
              }
              selecionada={contaSelecionada}
              onSelecionar={setContaSelecionada}
            />
          </section>

          {tipo === "PLANO" ? (
            <section>
              <p className="text-[15px] font-medium text-foreground">
                4. Duração
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {DURACOES.map((d) => (
                  <button
                    key={d.meses}
                    type="button"
                    onClick={() => setMeses(d.meses)}
                    className={cn(
                      "min-h-11 rounded-lg border px-4 py-2 text-sm font-semibold",
                      meses === d.meses
                        ? "border-[#1F5C3F] bg-[#1F5C3F]/10 text-[#1F5C3F]"
                        : "border-border text-muted",
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <label className="block text-[15px] font-medium text-foreground">
              5. Motivo{" "}
              <span className="text-red-500">*</span>
              <textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Ex.: parceria com barbeiros — 1ª mensalidade cortesia"
                className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-3 text-[15px] outline-none focus:border-accent/40"
                required
              />
            </label>
          </section>
        </div>

        <footer className="flex gap-3 border-t border-border p-5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-border py-2.5 text-sm text-muted"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void aplicar()}
            disabled={!podeAplicar()}
            className="flex-[2] rounded-xl bg-accent px-4 py-2.5 text-[15px] font-semibold text-white disabled:opacity-60 hover:bg-accent-hover"
          >
            {labelBotao}
          </button>
        </footer>
      </div>
    </div>
  );
}

function labelTipoItem(tipo: TipoCortesia): string {
  if (tipo === "PLANO") return "plano";
  if (tipo === "PACOTE") return "pacote";
  if (tipo === "FERRAMENTA") return "ferramenta";
  return "serviço";
}

function ItemPicker({
  tipo,
  selecionado,
  onSelecionar,
}: {
  tipo: TipoCortesia;
  selecionado: ItemCatalogo | null;
  onSelecionar: (i: ItemCatalogo | null) => void;
}) {
  const [q, setQ] = useState("");
  const [itens, setItens] = useState<ItemCatalogo[]>([]);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (selecionado) return;
    setCarregando(true);
    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(
            `/api/admin/cortesias/itens?tipo=${tipo}&q=${encodeURIComponent(q)}`,
          );
          const data = (await res.json()) as { itens?: ItemCatalogo[] };
          setItens(data.itens ?? []);
        } catch {
          setItens([]);
        } finally {
          setCarregando(false);
        }
      })();
    }, 220);
    return () => window.clearTimeout(t);
  }, [tipo, q, selecionado]);

  if (selecionado) {
    return (
      <div className="mt-2 rounded-xl border border-border bg-background px-4 py-3">
        <p className="text-[15px] font-semibold text-foreground">
          {selecionado.nome}
        </p>
        {selecionado.descricao ? (
          <p className="mt-0.5 text-sm text-muted">{selecionado.descricao}</p>
        ) : null}
        <p className="mt-1 text-sm text-muted">
          {selecionado.preco != null
            ? `Valor cheio ${formatarBRL(selecionado.preco)} → cortesia R$ 0`
            : "Cortesia com valor R$ 0"}
        </p>
        <button
          type="button"
          onClick={() => onSelecionar(null)}
          className="mt-2 text-xs text-muted hover:underline"
        >
          Trocar item
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Buscar ${labelTipoItem(tipo)}…`}
          className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-[15px] outline-none focus:border-accent/40"
        />
      </div>

      {carregando ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-3 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando itens do banco…
        </div>
      ) : itens.length === 0 ? (
        <p className="rounded-lg border border-border bg-background px-3 py-3 text-sm text-muted">
          Nenhum item ativo encontrado. Cadastre um{" "}
          {labelTipoItem(tipo)} antes de dar cortesia.
        </p>
      ) : (
        <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {itens.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelecionar(item)}
                className="flex w-full flex-col items-start gap-0.5 px-4 py-3 text-left hover:bg-foreground/5"
              >
                <span className="text-[15px] font-semibold text-foreground">
                  {item.nome}
                </span>
                {item.descricao ? (
                  <span className="text-sm text-muted">{item.descricao}</span>
                ) : null}
                <span className="text-xs text-muted">
                  {item.preco != null
                    ? `Valor cheio ${formatarBRL(item.preco)} · cortesia R$ 0`
                    : "Cortesia R$ 0"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ContaPicker({
  tipo,
  planIdSelecionado,
  selecionada,
  onSelecionar,
}: {
  tipo: TipoCortesia;
  planIdSelecionado?: string | null;
  selecionada: ResultadoBuscaConta | null;
  onSelecionar: (c: ResultadoBuscaConta | null) => void;
}) {
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<ResultadoBuscaConta[]>([]);
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    if (selecionada) return;
    const termo = q.trim();
    if (termo.length < 2) {
      setResultados([]);
      return;
    }
    const t = window.setTimeout(() => {
      void (async () => {
        setBuscando(true);
        try {
          const res = await fetch(
            `/api/admin/cortesias/buscar?q=${encodeURIComponent(termo)}`,
          );
          const data = (await res.json()) as {
            resultados?: ResultadoBuscaConta[];
          };
          setResultados(data.resultados ?? []);
        } catch {
          setResultados([]);
        } finally {
          setBuscando(false);
        }
      })();
    }, 260);
    return () => window.clearTimeout(t);
  }, [q, selecionada]);

  if (selecionada) {
    return (
      <div className="mt-2 rounded-xl border border-border bg-background px-4 py-3">
        <p className="text-[15px] font-semibold text-foreground">
          {selecionada.nome}
        </p>
        <p className="mt-0.5 text-sm text-muted">{selecionada.email}</p>
        {tipo === "PLANO" ? (
          selecionada.subscriptionId ? (
            <>
              <p className="mt-1 text-sm text-muted">
                {selecionada.planoNome} · próxima cobrança{" "}
                {selecionada.proximaCobranca
                  ? formatarData(selecionada.proximaCobranca)
                  : "—"}
              </p>
              {planIdSelecionado &&
              selecionada.planId &&
              selecionada.planId !== planIdSelecionado ? (
                <p className="mt-2 text-sm font-medium text-[var(--color-destructive)]">
                  A assinatura ativa desta conta é de outro plano.
                </p>
              ) : null}
            </>
          ) : (
            <p className="mt-2 text-sm font-medium text-[var(--color-destructive)]">
              Esta conta não tem assinatura ativa — cortesia de plano não se aplica.
            </p>
          )
        ) : null}
        <button
          type="button"
          onClick={() => onSelecionar(null)}
          className="mt-2 text-xs text-muted hover:underline"
        >
          Trocar cliente
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar cliente por nome, e-mail ou telefone…"
          className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-[15px] outline-none focus:border-accent/40"
        />
      </div>
      {buscando ? (
        <p className="rounded-lg border border-border bg-background px-3 py-3 text-sm text-muted">
          Buscando…
        </p>
      ) : resultados.length > 0 ? (
        <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {resultados.map((r) => (
            <li key={r.accountId}>
              <button
                type="button"
                onClick={() => onSelecionar(r)}
                className="flex w-full flex-col items-start gap-0.5 px-4 py-3 text-left hover:bg-foreground/5"
              >
                <span className="text-[15px] font-semibold text-foreground">
                  {r.nome}
                </span>
                <span className="text-sm text-muted">
                  {r.email}
                  {r.telefone ? ` · ${r.telefone}` : ""}
                </span>
                {tipo === "PLANO" ? (
                  <span className="text-xs text-muted">
                    {r.subscriptionId
                      ? `${r.planoNome ?? "Plano"} · próxima cobrança ${r.proximaCobranca ? formatarData(r.proximaCobranca) : "—"}`
                      : "Sem assinatura ativa"}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : q.trim().length >= 2 ? (
        <p className="rounded-lg border border-border bg-background px-3 py-3 text-sm text-muted">
          Nenhuma conta encontrada.
        </p>
      ) : null}
    </div>
  );
}

function formatarBRL(valor: number) {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

const MESES_LABEL = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const TIPO_BADGE_CLASS: Record<TipoCortesia, string> = {
  PLANO: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  PACOTE: "bg-purple-500/10 text-purple-400 border-purple-500/30",
  FERRAMENTA: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  SERVICO: "bg-amber-500/10 text-amber-400 border-amber-500/30",
};

function HistoricoCortesiasAccordion({
  historico,
}: {
  historico: HistoricoItem[];
}) {
  const [busca, setBusca] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<"TODOS" | TipoCortesia>("TODOS");
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set());

  const grupos = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const filtrados = historico.filter((h) => {
      if (filtroTipo !== "TODOS" && h.tipo !== filtroTipo) return false;
      if (!termo) return true;
      const campos = [
        h.clienteNome,
        h.clienteEmail,
        h.itemNome,
        h.motivo ?? "",
        h.aplicadoPorNome,
        TIPO_LABEL[h.tipo],
      ]
        .join(" ")
        .toLowerCase();
      return campos.includes(termo);
    });

    const mapa = new Map<
      string,
      { chave: string; label: string; itens: HistoricoItem[] }
    >();
    for (const item of filtrados) {
      const data = new Date(item.criadoEm);
      const chave = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
      const label = `${MESES_LABEL[data.getMonth()]} de ${data.getFullYear()}`;
      const grupo = mapa.get(chave);
      if (grupo) {
        grupo.itens.push(item);
      } else {
        mapa.set(chave, { chave, label, itens: [item] });
      }
    }
    return [...mapa.values()].sort((a, b) => (a.chave < b.chave ? 1 : -1));
  }, [historico, busca, filtroTipo]);

  function toggle(chave: string) {
    setAbertos((prev) => {
      const novo = new Set(prev);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por cliente, item, motivo ou admin…"
          className="w-full max-w-md rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
        />
        <div className="flex flex-wrap gap-1.5">
          {(["TODOS", "PLANO", "PACOTE", "FERRAMENTA", "SERVICO"] as const).map(
            (f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFiltroTipo(f)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium",
                  filtroTipo === f
                    ? "border-[#1F5C3F] bg-[#1F5C3F]/10 text-[#1F5C3F]"
                    : "border-border text-muted hover:text-foreground",
                )}
              >
                {f === "TODOS" ? "Todos" : TIPO_LABEL[f]}
              </button>
            ),
          )}
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {grupos.length === 0 ? (
          <AdminCard static className="p-8 text-center text-[15px] text-muted">
            {busca || filtroTipo !== "TODOS"
              ? "Nenhum resultado com esse filtro."
              : "Nenhuma cortesia registrada ainda."}
          </AdminCard>
        ) : (
          grupos.map((g, idx) => {
            const aberto =
              abertos.has(g.chave) ||
              (idx === 0 && !busca && filtroTipo === "TODOS" && abertos.size === 0);
            return (
              <AdminCard key={g.chave} static className="overflow-hidden p-0">
                <button
                  type="button"
                  onClick={() => toggle(g.chave)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-foreground/[0.03]"
                >
                  <div>
                    <p className="text-[15px] font-semibold text-foreground">
                      {g.label}
                    </p>
                    <p className="text-sm text-muted">
                      {g.itens.length}{" "}
                      {g.itens.length === 1 ? "cortesia" : "cortesias"}
                      {g.itens.some((i) => i.tipo === "PLANO") ? (
                        <>
                          {" "}
                          ·{" "}
                          {g.itens
                            .filter((i) => i.tipo === "PLANO")
                            .reduce((acc, i) => acc + i.meses, 0)}{" "}
                          meses de plano
                        </>
                      ) : null}
                    </p>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-muted transition-transform",
                      aberto && "rotate-180",
                    )}
                    aria-hidden
                  />
                </button>
                {aberto ? (
                  <ul className="divide-y divide-border border-t border-border">
                    {g.itens.map((h) => (
                      <li key={h.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                              TIPO_BADGE_CLASS[h.tipo],
                            )}
                          >
                            {TIPO_LABEL[h.tipo]}
                          </span>
                          <p className="text-[15px] font-semibold text-foreground">
                            {h.clienteNome}
                            {h.tipo === "PLANO"
                              ? ` · ${h.meses} ${h.meses === 1 ? "mês" : "meses"}`
                              : ""}
                          </p>
                        </div>
                        <p className="mt-0.5 text-sm text-muted">
                          {h.clienteEmail} · {h.itemNome}
                        </p>
                        <p className="mt-0.5 text-sm text-muted">
                          {h.tipo === "PLANO" && h.proximaCobrancaNova
                            ? `Próxima cobrança ${formatarData(h.proximaCobrancaNova)} · `
                            : ""}
                          {formatarDataHora(h.criadoEm)} · {h.aplicadoPorNome}
                          {h.valorIsentado != null && h.valorIsentado > 0
                            ? ` · Isento ${formatarBRL(h.valorIsentado)}`
                            : ""}
                        </p>
                        {h.motivo ? (
                          <p className="mt-1 text-sm text-foreground">
                            {h.motivo}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </AdminCard>
            );
          })
        )}
      </div>
    </div>
  );
}
