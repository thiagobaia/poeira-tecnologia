"use client";

import {
  AlertCircle,
  ArrowLeft,
  ArrowRightLeft,
  CheckCheck,
  CheckCircle2,
  Hand,
  Inbox,
  Layers,
  MessageCircle,
  Plug,
  QrCode,
  RotateCcw,
  Search,
  Send,
  Settings2,
  StickyNote,
  UserRound,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { CrmSetores } from "@/components/crm-plataforma/crm-setores";
import { ConteudoMensagem } from "@/components/tenant/conversas/conversas-view";
import { WhatsappConexao } from "@/components/tenant/whatsapp-conexao";
import { Avatar } from "@/components/admin-novo/kit";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";

type Item = {
  id: string;
  nome: string | null;
  telefone: string;
  setorId: string | null;
  responsavelId: string | null;
  responsavelNome: string | null;
  status: "ABERTA" | "RESOLVIDA";
  naoLidas: number;
  ultimaMensagemEm: string;
  ultimaPrevia: string | null;
};
type Contagem = { n: number; esperando: number };
type Setor = { id: string; nome: string; cor: string };
type Lista = {
  conversas: Item[];
  pastas: { todos: Contagem; entrada: Contagem; meus: Contagem };
  setores: (Setor & Contagem)[];
  todosSetores: Setor[];
  whatsapp: boolean;
  eu: { userId: string; admin: boolean };
};
type Mensagem = {
  id: string;
  direcao: "ENTRADA" | "SAIDA" | "NOTA" | "EVENTO";
  autorNome: string | null;
  texto: string;
  enviada: boolean;
  criadoEm: string;
  midiaTipo: "AUDIO" | "FOTO" | "VIDEO" | "DOCUMENTO" | "FIGURINHA" | null;
  midiaMime: string | null;
  temArquivo: boolean;
};
type Aberta = { conversa: Omit<Item, "naoLidas" | "ultimaMensagemEm" | "ultimaPrevia">; mensagens: Mensagem[] };

const API = "/api/admin/crm";

function telefoneBonito(t: string) {
  const d = t.replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}
const diaDe = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
function rotuloDia(iso: string) {
  const d = diaDe(iso);
  if (d === diaDe(new Date().toISOString())) return "Hoje";
  if (d === diaDe(new Date(Date.now() - 86_400_000).toISOString())) return "Ontem";
  return d;
}
function quando(iso: string) {
  const r = rotuloDia(iso);
  return r === "Hoje" ? hora(iso) : r === "Ontem" ? "ontem" : r.replace(/\/\d{4}$/, "");
}
function espera(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
  return `${Math.floor(min / 1440)}d`;
}
const sigla = (nome: string) => nome.trim().slice(0, 2).toUpperCase();

/**
 * CRM do WhatsApp da plataforma, no jeito do Pulso: setores na barra da
 * esquerda, fila no meio, conversa à direita. Admin vê tudo e cuida dos setores
 * e da conexão; quem é da equipe vê a Entrada e os setores dele.
 */
export function CrmView() {
  const [lista, setLista] = useState<Lista | null>(null);
  const [pasta, setPasta] = useState<string>("todos");
  const [status, setStatus] = useState<"ABERTA" | "RESOLVIDA">("ABERTA");
  const [busca, setBusca] = useState("");
  const [abertaId, setAbertaId] = useState<string | null>(null);
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const [texto, setTexto] = useState("");
  const [nota, setNota] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [conexao, setConexao] = useState(false);
  const [setoresAberto, setSetoresAberto] = useState(false);
  const rolagem = useRef<HTMLDivElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const whatsapp = lista?.whatsapp ?? true;

  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ajustar = () => {
      const topo = el.getBoundingClientRect().top + window.scrollY;
      el.style.height = window.innerWidth >= 768 ? `${Math.max(520, window.innerHeight - topo - 24)}px` : "";
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, [whatsapp]);

  const carregarLista = useCallback(async () => {
    const p = new URLSearchParams({ setor: pasta, status });
    if (busca.trim()) p.set("q", busca.trim());
    const r = await fetch(`${API}/conversas?${p}`, { cache: "no-store" });
    if (r.ok) setLista(await r.json());
  }, [pasta, status, busca]);

  const carregarAberta = useCallback(async (id: string) => {
    const r = await fetch(`${API}/conversas/${id}`, { cache: "no-store" });
    if (r.ok) setAberta(await r.json());
    else if (r.status === 404) {
      // Saiu do alcance (ex.: transferida para um setor que a pessoa não atende).
      setAbertaId(null);
      setAberta(null);
    }
  }, []);

  useEffect(() => {
    const primeira = setTimeout(() => void carregarLista(), busca ? 250 : 0);
    const t = setInterval(() => {
      if (!document.hidden) void carregarLista();
    }, 5000);
    return () => {
      clearTimeout(primeira);
      clearInterval(t);
    };
  }, [carregarLista, busca]);

  useEffect(() => {
    if (!abertaId) return;
    const primeira = setTimeout(() => void carregarAberta(abertaId), 0);
    const t = setInterval(() => {
      if (!document.hidden) void carregarAberta(abertaId);
    }, 3000);
    return () => {
      clearTimeout(primeira);
      clearInterval(t);
    };
  }, [abertaId, carregarAberta]);

  const ultimaId = aberta?.mensagens.at(-1)?.id;
  useEffect(() => {
    const el = rolagem.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [ultimaId]);

  function abrir(i: Item) {
    setAbertaId(i.id);
    if (i.id !== aberta?.conversa.id) setAberta(null);
    if (i.naoLidas) setLista((l) => (l ? { ...l, conversas: l.conversas.map((x) => (x.id === i.id ? { ...x, naoLidas: 0 } : x)) } : l));
  }

  async function ajustar(dados: { setorId?: string | null; responsavel?: "eu" | null; status?: "ABERTA" | "RESOLVIDA" }, ok?: string) {
    if (!abertaId) return;
    const r = await fetch(`${API}/conversas/${abertaId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(dados) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(j.erro ?? "Não deu para salvar. Tente de novo.");
    if (ok) toast.success(ok);
    await Promise.all([carregarAberta(abertaId), carregarLista()]);
  }

  async function enviar() {
    if (!abertaId || !texto.trim() || enviando) return;
    setEnviando(true);
    const r = await fetch(`${API}/conversas/${abertaId}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texto, nota }) });
    setEnviando(false);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(j.erro ?? "Não deu para enviar.");
    if (j.aviso) toast.warning(j.aviso);
    setTexto("");
    setNota(false);
    await Promise.all([carregarAberta(abertaId), carregarLista()]);
  }

  const setorDe = (id: string | null) => lista?.todosSetores.find((s) => s.id === id) ?? null;
  const pastas: { id: string; nome: string; cor?: string; icone?: typeof Inbox; c: Contagem }[] = lista
    ? [
        { id: "todos", nome: "Todas", icone: Layers, c: lista.pastas.todos },
        { id: "entrada", nome: "Entrada", icone: Inbox, c: lista.pastas.entrada },
        { id: "meus", nome: "Minhas", icone: UserRound, c: lista.pastas.meus },
        ...lista.setores.map((s) => ({ id: s.id, nome: s.nome, cor: s.cor, c: s })),
      ]
    : [];
  const atual = pastas.find((p) => p.id === pasta);
  const itens = lista?.conversas ?? null;
  const esperando = (itens ?? []).filter((i) => i.naoLidas > 0).length;
  const c = aberta?.conversa;
  const minha = c?.responsavelId === lista?.eu.userId;

  const porDia: { dia: string; mensagens: Mensagem[] }[] = [];
  for (const m of aberta?.mensagens ?? []) {
    const dia = rotuloDia(m.criadoEm);
    if (porDia.at(-1)?.dia === dia) porDia.at(-1)!.mensagens.push(m);
    else porDia.push({ dia, mensagens: [m] });
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 pt-2">
        <h1 className="font-display text-[34px] font-bold leading-none tracking-[-0.035em] text-foreground sm:text-[40px]">Atendimento</h1>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground">
          <span className={cn("size-2 rounded-full", whatsapp ? "bg-emerald-500" : "bg-orange-500")} aria-hidden />
          WhatsApp {whatsapp ? "conectado" : "desconectado"}
        </span>
        {lista?.eu.admin ? (
          <div className="ml-auto flex items-center gap-1">
            <button type="button" onClick={() => setSetoresAberto(true)} className="admin-pilula inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-foreground">
              <Settings2 className="size-4" aria-hidden /> Setores
            </button>
            <button type="button" onClick={() => setConexao(true)} className="admin-pilula inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-foreground">
              <Plug className="size-4" aria-hidden /> WhatsApp
            </button>
          </div>
        ) : null}
      </div>

      {!whatsapp ? (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[22px] bg-orange-500/10 py-2 pl-4 pr-2 text-sm text-foreground">
          <AlertCircle className="size-4 shrink-0 text-orange-600" aria-hidden />
          <span className="flex-1">
            {lista?.eu.admin
              ? "Conecte o WhatsApp da empresa para receber e responder aqui. A equipe atende pelo mesmo número, cada um no seu setor."
              : "O WhatsApp da empresa está desconectado. Peça ao admin para conectar."}
          </span>
          {lista?.eu.admin ? (
            <button type="button" onClick={() => setConexao(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-semibold text-background">
              <QrCode className="size-4" aria-hidden /> Conectar
            </button>
          ) : null}
        </div>
      ) : null}

      <div ref={caixa} className="admin-bloco grid gap-3 rounded-[28px] p-0 md:grid-cols-[84px_340px_minmax(0,1fr)] md:p-3 2xl:grid-cols-[84px_340px_minmax(0,1fr)_300px]">
        {/* Setores */}
        <nav aria-label="Setores" className="admin-trilho-grupo hidden flex-col items-center gap-1 overflow-y-auto rounded-[22px] py-3 md:flex">
          {pastas.map((p, idx) => {
            const ativa = pasta === p.id;
            const I = p.icone;
            return (
              <div key={p.id} className="w-full">
                {idx === 3 ? <div className="mx-auto my-1.5 h-px w-10 bg-border" aria-hidden /> : null}
                <button type="button" onClick={() => setPasta(p.id)} className="group flex w-full flex-col items-center gap-1 px-1 py-1.5" aria-pressed={ativa}>
                  <span
                    className={cn(
                      "relative grid size-11 place-items-center rounded-full text-sm font-bold transition-colors",
                      ativa ? "bg-[var(--accent)] text-white shadow-sm" : "bg-foreground/[0.05] text-muted group-hover:text-foreground",
                    )}
                    style={p.cor && !ativa ? { color: p.cor } : undefined}
                  >
                    {I ? <I className="size-5" aria-hidden /> : sigla(p.nome)}
                    {p.c.esperando ? (
                      <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-5 text-white">{p.c.esperando}</span>
                    ) : null}
                  </span>
                  <span className={cn("max-w-full truncate px-0.5 text-[11px] leading-tight", ativa ? "font-semibold text-foreground" : "text-muted")}>
                    {p.nome} <span className="tabular-nums opacity-60">{p.c.n}</span>
                  </span>
                </button>
              </div>
            );
          })}
        </nav>

        {/* Fila */}
        <aside className={cn("admin-cartao flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[22px]", abertaId && "hidden md:flex")}>
          <div className="flex items-center gap-3 px-4 pb-2 pt-4">
            <span className="grid size-9 place-items-center rounded-full bg-foreground/[0.05]" style={atual?.cor ? { color: atual.cor } : undefined}>
              {atual?.icone ? <atual.icone className="size-4.5" aria-hidden /> : <Users className="size-4.5" aria-hidden />}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold text-foreground">{atual?.id === "todos" ? "Todas as conversas" : (atual?.nome ?? "…")}</span>
              <span className={cn("block text-xs", esperando ? "text-red-600" : "text-muted")}>
                {status === "RESOLVIDA" ? "Resolvidas" : esperando ? `${esperando} esperando resposta` : "Ninguém esperando"}
              </span>
            </span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto border-b border-border px-3 py-2 md:hidden">
            {pastas.map((p) => (
              <button key={p.id} type="button" onClick={() => setPasta(p.id)} className={cn("shrink-0 rounded-full border px-3 py-1 text-sm", pasta === p.id ? "border-transparent bg-foreground text-background" : "border-border text-foreground")}>
                {p.nome} <span className="opacity-70">{p.c.n}</span>
              </button>
            ))}
          </div>
          <div className="px-3 pt-3">
            <label className="flex h-10 items-center gap-2 rounded-full border border-border bg-foreground/[0.02] px-3.5">
              <Search className="size-4 text-muted" aria-hidden />
              <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nome ou telefone" className="w-full bg-transparent text-sm text-foreground outline-none" />
            </label>
          </div>
          <div className="mx-3 mb-1 mt-3 flex gap-1 rounded-full bg-foreground/[0.05] p-1 text-sm" role="tablist">
            {(["ABERTA", "RESOLVIDA"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={status === s}
                onClick={() => setStatus(s)}
                className={cn("h-8 flex-1 rounded-full", status === s ? "bg-surface font-semibold text-foreground shadow-sm" : "text-muted hover:text-foreground")}
              >
                {s === "ABERTA" ? "Abertas" : "Resolvidas"}
              </button>
            ))}
          </div>
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            {itens === null ? <li className="p-4 text-sm text-muted">Carregando…</li> : null}
            {itens !== null && itens.length === 0 ? (
              <li className="p-8 text-center text-sm text-muted">
                <Inbox className="mx-auto mb-2 size-6" aria-hidden />
                {status === "RESOLVIDA" ? "Nenhuma conversa resolvida aqui." : "Nenhuma conversa aqui. Quando alguém chamar no WhatsApp, aparece na Entrada."}
              </li>
            ) : null}
            {(itens ?? []).map((i) => {
              const s = setorDe(i.setorId);
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => abrir(i)}
                    className={cn(
                      "flex w-full gap-3 rounded-[18px] px-3 py-3 text-left transition-colors",
                      abertaId === i.id ? "admin-cartao-escuro [&_.text-muted]:!text-white/60 [&_.text-foreground]:!text-white" : "hover:bg-foreground/[0.04]",
                    )}
                  >
                    <Avatar nome={i.nome ?? telefoneBonito(i.telefone)} tamanho={40} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold text-foreground">{i.nome ?? telefoneBonito(i.telefone)}</span>
                        {i.naoLidas && i.status === "ABERTA" ? (
                          <span className="shrink-0 rounded-full bg-red-500/10 px-2 text-[11px] font-semibold text-red-600">{espera(i.ultimaMensagemEm)}</span>
                        ) : (
                          <span className="shrink-0 text-xs text-muted">{quando(i.ultimaMensagemEm)}</span>
                        )}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={cn("truncate text-sm", i.naoLidas ? "font-semibold text-foreground" : "text-muted")}>{i.ultimaPrevia}</span>
                        {i.naoLidas ? (
                          <span className="ml-auto grid min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold leading-5 text-white">{i.naoLidas}</span>
                        ) : null}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                        <span className="inline-flex items-center gap-1 rounded-full px-2 py-px" style={s ? { color: s.cor, backgroundColor: `${s.cor}1a` } : undefined}>
                          {s ? s.nome : <span className="text-muted">Entrada</span>}
                        </span>
                        <span className="inline-flex items-center gap-1 text-muted">
                          <UserRound className="size-3" aria-hidden />
                          {i.responsavelId === lista?.eu.userId ? "Você" : (i.responsavelNome ?? "Na fila")}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Conversa */}
        <section className={cn("admin-cartao flex min-h-[70dvh] min-w-0 flex-col overflow-hidden rounded-[22px] md:min-h-0", !abertaId && "hidden md:flex")}>
          {!c ? (
            <div className="m-auto max-w-xs p-8 text-center">
              <span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]"><MessageCircle className="size-6" aria-hidden /></span>
              <p className="font-semibold text-foreground">{abertaId ? "Carregando…" : "Nenhuma conversa aberta"}</p>
              {abertaId ? null : <p className="mt-1 text-sm text-muted">Escolha alguém na lista pra ler e responder. Quem espera há mais tempo aparece em vermelho.</p>}
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-center gap-3 border-b border-[var(--color-border-subtle,var(--border))] px-4 py-3">
                <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-foreground/[0.05] md:hidden" aria-label="Voltar" onClick={() => { setAbertaId(null); setAberta(null); }}>
                  <ArrowLeft className="size-4" aria-hidden />
                </button>
                <Avatar nome={c.nome ?? telefoneBonito(c.telefone)} tamanho={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foreground">{c.nome ?? telefoneBonito(c.telefone)}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    <span>{telefoneBonito(c.telefone)}</span>
                    <span>· {minha ? "com você" : c.responsavelNome ? `com ${c.responsavelNome}` : "ninguém pegou ainda"}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="relative inline-flex items-center">
                    <span className="sr-only">Transferir para o setor</span>
                    <ArrowRightLeft className="pointer-events-none absolute left-3 size-3.5 text-muted" aria-hidden />
                    <select
                      value={c.setorId ?? ""}
                      onChange={(e) => {
                        const id = e.target.value || null;
                        const nome = id ? setorDe(id)?.nome : "Entrada";
                        void ajustar({ setorId: id }, `Transferida para ${nome}.`);
                      }}
                      className="min-h-9 appearance-none rounded-full border border-border bg-surface py-1 pl-8 pr-4 text-sm font-medium text-foreground"
                      title="Transferir para outro setor"
                    >
                      <option value="">Entrada</option>
                      {lista?.todosSetores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
                    </select>
                  </label>
                  {minha ? (
                    <button type="button" onClick={() => void ajustar({ responsavel: null })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm font-medium text-foreground hover:bg-foreground/[0.03]">
                      <RotateCcw className="size-4" aria-hidden /> Devolver
                    </button>
                  ) : (
                    <button type="button" onClick={() => void ajustar({ responsavel: "eu" })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm font-semibold text-foreground hover:bg-foreground/[0.03]">
                      <Hand className="size-4" aria-hidden /> Pegar
                    </button>
                  )}
                  {c.status === "ABERTA" ? (
                    <button type="button" onClick={() => void ajustar({ status: "RESOLVIDA" }, "Conversa resolvida.")} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-semibold text-background hover:opacity-90">
                      <CheckCircle2 className="size-4" aria-hidden /> Resolver
                    </button>
                  ) : (
                    <button type="button" onClick={() => void ajustar({ status: "ABERTA" })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-sm font-semibold text-foreground">
                      <RotateCcw className="size-4" aria-hidden /> Reabrir
                    </button>
                  )}
                </div>
              </header>

              <div ref={rolagem} className="min-h-0 flex-1 overflow-y-auto bg-foreground/[0.025] px-4 py-4 sm:px-6">
                {porDia.map((g) => (
                  <div key={g.dia} className="space-y-2">
                    <div className="flex justify-center py-2">
                      <span className="rounded-full border border-border bg-surface px-3 py-0.5 text-xs text-muted shadow-sm">{g.dia}</span>
                    </div>
                    {g.mensagens.map((m) =>
                      m.direcao === "EVENTO" ? (
                        <p key={m.id} className="text-center text-xs text-muted">
                          {m.texto} · {hora(m.criadoEm)}
                        </p>
                      ) : m.direcao === "NOTA" ? (
                        <div key={m.id} className="mx-auto flex max-w-md items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
                          <StickyNote className="mt-px size-3.5 shrink-0 text-amber-600" aria-hidden />
                          <span>
                            <strong className="font-semibold">{m.autorNome ?? "Equipe"}</strong> · {m.texto}
                          </span>
                        </div>
                      ) : (
                        <div key={m.id} className={cn("flex", m.direcao === "SAIDA" ? "justify-end" : "justify-start")}>
                          <div
                            className={cn(
                              "max-w-[75%] whitespace-pre-wrap rounded-[20px] px-4 py-2.5 text-[15px] leading-snug shadow-[0_1px_2px_rgba(0,0,0,0.06)]",
                              m.direcao === "SAIDA" ? "rounded-br-md bg-[var(--accent)] text-white [&_.text-muted]:!text-white/70" : "rounded-bl-md bg-surface text-foreground",
                            )}
                          >
                            {m.direcao === "SAIDA" ? <span className="mb-0.5 block text-xs font-semibold text-white/80">{m.autorNome ?? "Equipe"}</span> : null}
                            <ConteudoMensagem m={m} src={`${API}/midia?id=${encodeURIComponent(m.id)}`} />
                            <span className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted">
                              {hora(m.criadoEm)}
                              {m.direcao === "SAIDA" ? (
                                m.enviada ? <CheckCheck className="size-3.5" aria-label="Enviada" /> : <span className="font-semibold">não saiu</span>
                              ) : null}
                            </span>
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                ))}
              </div>

              <form
                className={cn("border-t border-[var(--color-border-subtle,var(--border))] px-4 pb-3 pt-2", nota && "bg-amber-500/[0.07]")}
                onSubmit={(e) => {
                  e.preventDefault();
                  void enviar();
                }}
              >
                <div className="mb-2 flex items-center gap-1 text-sm">
                  <button type="button" onClick={() => setNota(false)} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1", !nota ? "bg-foreground/[0.07] font-semibold text-foreground" : "text-muted")}>
                    <MessageCircle className="size-3.5" aria-hidden /> Responder
                  </button>
                  <button type="button" onClick={() => setNota(true)} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1", nota ? "bg-amber-500/15 font-semibold text-foreground" : "text-muted")}>
                    <StickyNote className="size-3.5" aria-hidden /> Nota interna
                  </button>
                  <span className="ml-auto hidden text-xs text-muted sm:block">
                    {nota ? "Só a equipe vê" : c.responsavelId ? "" : "Quem responde primeiro fica com a conversa"}
                  </span>
                </div>
                <div className="flex items-end gap-2">
                  <textarea
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void enviar();
                      }
                    }}
                    rows={1}
                    placeholder={nota ? "Nota interna: o contato não vê" : whatsapp ? "Escreva a resposta" : "Escreva (sai quando o WhatsApp conectar)"}
                    className="max-h-40 min-h-11 flex-1 resize-none rounded-[22px] border border-border bg-foreground/[0.03] px-4 py-2.5 text-[15px] text-foreground outline-none [field-sizing:content] focus:border-foreground/30"
                  />
                  <button
                    type="submit"
                    disabled={enviando || !texto.trim()}
                    aria-label={nota ? "Salvar nota" : "Enviar"}
                    className={cn("grid size-11 shrink-0 place-items-center rounded-full text-white transition-opacity disabled:opacity-40", nota ? "bg-amber-600" : "bg-accent")}
                  >
                    {nota ? <StickyNote className="size-4" aria-hidden /> : <Send className="size-4" aria-hidden />}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>

        {/* Contato */}
        <aside className="admin-cartao hidden min-h-0 flex-col overflow-y-auto rounded-[22px] p-5 2xl:flex">
          {!c ? (
            <div className="m-auto text-center text-sm text-muted">Os dados do contato aparecem aqui.</div>
          ) : (
            <>
              <div className="flex flex-col items-center text-center">
                <Avatar nome={c.nome ?? telefoneBonito(c.telefone)} tamanho={72} />
                <p className="mt-4 text-lg font-semibold text-foreground">{c.nome ?? telefoneBonito(c.telefone)}</p>
                <p className="text-sm text-muted">{telefoneBonito(c.telefone)}</p>
                <a href={`https://wa.me/${c.telefone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer"
                  className="admin-pilula mt-4 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-foreground">
                  <MessageCircle className="size-4" aria-hidden /> Abrir no WhatsApp
                </a>
              </div>
              <dl className="mt-6 divide-y divide-[var(--color-border-subtle,var(--border))] text-sm">
                {[
                  ["Situação", c.status === "ABERTA" ? "Aberta" : "Resolvida"],
                  ["Setor", setorDe(c.setorId)?.nome ?? "Entrada"],
                  ["Com quem", minha ? "Você" : (c.responsavelNome ?? "Ninguém ainda")],
                  ["Mensagens", String((aberta?.mensagens ?? []).filter((m) => m.direcao === "ENTRADA" || m.direcao === "SAIDA").length)],
                  ["Primeiro contato", aberta?.mensagens[0] ? new Date(aberta.mensagens[0].criadoEm).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(".", "") : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-3 py-3">
                    <dt className="text-muted">{k}</dt>
                    <dd className="text-right font-medium text-foreground">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-auto pt-6 text-xs text-muted">Notas internas ficam só pra equipe. Use a aba &quot;Nota interna&quot; embaixo da conversa.</p>
            </>
          )}
        </aside>
      </div>

      {lista?.eu.admin ? (
        <>
          <Sheet open={conexao} onClose={() => setConexao(false)} title="WhatsApp da empresa" description="O número onde seus clientes falam com o suporte, o financeiro e o comercial.">
            <WhatsappConexao api={`${API}/whatsapp`} onMudou={(v) => setLista((l) => (l ? { ...l, whatsapp: v } : l))} />
          </Sheet>
          <Sheet open={setoresAberto} onClose={() => setSetoresAberto(false)} title="Setores" description="Crie, renomeie e escolha quem atende cada setor.">
            <CrmSetores aoMudar={() => void carregarLista()} />
          </Sheet>
        </>
      ) : null}
    </div>
  );
}
