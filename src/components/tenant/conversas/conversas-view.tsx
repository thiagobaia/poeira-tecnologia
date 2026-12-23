"use client";

import {
  ArrowLeft,
  Bot,
  CalendarCheck,
  CheckCheck,
  ChevronDown,
  CircleSlash,
  FileText,
  Hand,
  ImageIcon,
  Inbox,
  MessageCircle,
  Mic,
  Paperclip,
  QrCode,
  Search,
  Send,
  Sparkles,
  StickyNote,
  UserRound,
  Users,
  Video,
  X,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { pegarRascunho } from "@/components/tenant/conversas/abrir-conversa";
import { ClienteDaConversa } from "@/components/tenant/conversas/cliente-da-conversa";
import { IaAjustes } from "@/components/tenant/conversas/ia-ajustes";
import { WhatsappConexao } from "@/components/tenant/whatsapp-conexao";
import { PageHeader } from "@/components/ui/page-header";
import { GravarAudio } from "@/components/tenant/conversas/gravar-audio";
import { Sheet } from "@/components/ui/sheet";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { cn } from "@/lib/cn";

const ETAPAS = [
  { id: "NOVO", nome: "Novos" },
  { id: "CONVERSANDO", nome: "Conversando" },
  { id: "AGENDOU", nome: "Agendou" },
  { id: "CLIENTE", nome: "Clientes" },
  { id: "PERDIDO", nome: "Perdidos" },
] as const;

type Etapa = (typeof ETAPAS)[number]["id"];

type Item = {
  id: string;
  nome: string | null;
  telefone: string;
  etapa: Etapa;
  naoLidas: number;
  ultimaMensagemEm: string;
  ultimaPrevia: string | null;
  iaLigada: boolean;
};

type Mensagem = {
  id: string;
  direcao: "ENTRADA" | "SAIDA" | "NOTA";
  autor: "CLIENTE" | "EQUIPE" | "IA";
  autorNome: string | null;
  texto: string;
  enviada: boolean;
  criadoEm: string;
  midiaTipo: "AUDIO" | "FOTO" | "VIDEO" | "DOCUMENTO" | "FIGURINHA" | null;
  midiaMime: string | null;
  temArquivo: boolean;
};

type Aberta = {
  conversa: {
    id: string;
    nome: string | null;
    telefone: string;
    etapa: Etapa;
    iaLigada: boolean;
    iaPausadaAte: string | null;
    cliente: { id: string; nome: string } | null;
  };
  mensagens: Mensagem[];
};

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

/** "esperando 12 min" / "5h40" / "2d" desde a última mensagem. */
function espera(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
  return `${Math.floor(min / 1440)}d`;
}

const ICONE_ETAPA = { TODAS: Inbox, NOVO: Sparkles, CONVERSANDO: MessageCircle, AGENDOU: CalendarCheck, CLIENTE: UserRound, PERDIDO: CircleSlash } as const;
const TOM_ETAPA: Record<Etapa, string> = {
  NOVO: "bg-[var(--pop)] text-[#1d1d1f]",
  CONVERSANDO: "bg-[var(--suave)] text-foreground",
  AGENDOU: "bg-[var(--accent)] text-[var(--accent-contrast)]",
  CLIENTE: "bg-[var(--trilho)] text-foreground",
  PERDIDO: "bg-concreto/[0.08] text-aco",
};

/** A conversa pode estar com a IA e mesmo assim ninguém responder: a tela diz o que falta. */
const IA_PARADA = {
  SEM_IA: "A IA não está disponível nesta plataforma. Só a equipe responde.",
  SEM_CHAVE: "A IA não responde ninguém: falta salvar a chave.",
  DESLIGADA: "A IA não responde ninguém: ela está desligada.",
} as const;

type Aba = "todas" | "naoLidas" | "ia" | "equipe";
const ABAS: { id: Aba; nome: string }[] = [
  { id: "todas", nome: "Todas" },
  { id: "naoLidas", nome: "Não lidas" },
  { id: "ia", nome: "IA" },
  { id: "equipe", nome: "Equipe" },
];

export function ConversasView({
  tenant,
  linkCliente,
  abrirId,
}: {
  tenant: string;
  linkCliente: string;
  /** Conversa que já chega aberta (ex.: "Chamar de volta" em Clientes). */
  abrirId?: string;
}) {
  const [conexaoAberta, setConexaoAberta] = useState(false);
  const q = `tenant=${encodeURIComponent(tenant)}`;
  const [itens, setItens] = useState<Item[] | null>(null);
  const [contagem, setContagem] = useState<Record<string, number>>({});
  const [esperandoPor, setEsperandoPor] = useState<Record<string, number>>({});
  const [whatsapp, setWhatsapp] = useState(true);
  const [parada, setParada] = useState<keyof typeof IA_PARADA | null>(null);
  const [filtro, setFiltro] = useState<Etapa | "TODAS">("TODAS");
  const [aba, setAba] = useState<Aba>("todas");
  const [busca, setBusca] = useState("");
  const [abertaId, setAbertaId] = useState<string | null>(abrirId ?? null);
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const [texto, setTexto] = useState("");
  const [nota, setNota] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [gravando, setGravando] = useState(false);
  const seletor = useRef<HTMLInputElement>(null);
  const [ajustes, setAjustes] = useState(false);
  const [infoAberta, setInfoAberta] = useState(false);
  const campoTexto = useRef<HTMLTextAreaElement>(null);

  // Quem mandou pra cá deixou a mensagem pronta: a pessoa confere e envia.
  useEffect(() => {
    if (!abrirId) return;
    const t = setTimeout(() => {
      const pronto = pegarRascunho(abrirId);
      if (pronto) setTexto(pronto);
      campoTexto.current?.focus();
    }, 0);
    return () => clearTimeout(t);
  }, [abrirId]);
  const rolagem = useRef<HTMLDivElement>(null);
  const caixa = useRef<HTMLDivElement>(null);

  // A caixa ocupa a altura que sobra na tela: lista e conversa rolam por dentro.
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ajustar = () => {
      const topo = el.getBoundingClientRect().top + window.scrollY;
      el.style.height = window.innerWidth >= 768 ? `${Math.max(520, window.innerHeight - topo - 16)}px` : "";
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, [whatsapp, parada]);

  const carregarLista = useCallback(async () => {
    const p = new URLSearchParams({ tenant });
    if (filtro !== "TODAS") p.set("etapa", filtro);
    if (busca.trim()) p.set("q", busca.trim());
    const r = await fetch(`/api/tenant/conversas?${p}`, { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    setItens(j.conversas);
    setContagem(j.contagem);
    setEsperandoPor(j.esperando ?? {});
    setWhatsapp(j.whatsapp);
    setParada(j.iaParada ?? null);
  }, [tenant, filtro, busca]);

  const carregarAberta = useCallback(async (id: string) => {
    const r = await fetch(`/api/tenant/conversas/${id}?${q}`, { cache: "no-store" });
    if (r.ok) setAberta(await r.json());
  }, [q]);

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
    if (i.id !== abertaId) {
      setTexto("");
      setNota(false);
      setArquivo(null);
      setGravando(false);
      setAberta(null);
    }
    setAbertaId(i.id);
    if (!i.naoLidas) return;
    // Lida ao abrir: tira a bolinha já, sem esperar a próxima atualização.
    setItens((l) => l?.map((x) => (x.id === i.id ? { ...x, naoLidas: 0 } : x)) ?? l);
    setEsperandoPor((m) => ({ ...m, [i.etapa]: Math.max(0, (m[i.etapa] ?? 0) - 1) }));
  }

  async function ajustar(dados: { etapa?: Etapa; iaLigada?: boolean }) {
    if (!abertaId) return;
    const r = await fetch(`/api/tenant/conversas/${abertaId}?${q}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(dados),
    });
    if (!r.ok) return toast.error("Não deu para salvar. Tente de novo.");
    await Promise.all([carregarAberta(abertaId), carregarLista()]);
  }

  function escolher(f: File | undefined) {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$|^application\/pdf$/.test(f.type)) return void toast.error("Mande foto (JPG, PNG, WEBP) ou PDF.");
    if (f.size > 16 * 1024 * 1024) return void toast.error("Arquivo grande demais: o limite é 16 MB.");
    setNota(false);
    setArquivo(f);
  }

  async function enviarArquivo(f: File, legenda: string) {
    if (!abertaId || enviando) return false;
    setEnviando(true);
    const corpo = new FormData();
    corpo.set("arquivo", f);
    corpo.set("texto", legenda);
    const r = await fetch(`/api/tenant/conversas/${abertaId}?${q}`, { method: "POST", body: corpo }).catch(() => null);
    setEnviando(false);
    const j = await r?.json().catch(() => ({}));
    if (!r?.ok) {
      toast.error(j?.erro ?? "Não deu para enviar.");
      return false;
    }
    if (j.aviso) toast.warning(j.aviso);
    await Promise.all([carregarAberta(abertaId), carregarLista()]);
    return true;
  }

  async function enviar() {
    if (arquivo && !nota) {
      if (await enviarArquivo(arquivo, texto)) {
        setArquivo(null);
        setTexto("");
      }
      return;
    }
    if (!abertaId || !texto.trim() || enviando) return;
    setEnviando(true);
    const r = await fetch(`/api/tenant/conversas/${abertaId}?${q}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ texto, nota }),
    });
    setEnviando(false);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(j.erro ?? "Não deu para enviar.");
    if (j.aviso) toast.warning(j.aviso);
    setTexto("");
    setNota(false);
    await Promise.all([carregarAberta(abertaId), carregarLista()]);
  }

  const total = Object.values(contagem).reduce((a, b) => a + b, 0);
  const totalEsperando = Object.values(esperandoPor).reduce((a, b) => a + b, 0);
  // n = conversas na etapa; esperando = quantas ninguém leu (a bolinha, que some ao abrir).
  const etapasComTodas = [
    { id: "TODAS" as const, nome: "Todas", n: total, esperando: totalEsperando },
    ...ETAPAS.map((e) => ({ ...e, n: contagem[e.id] ?? 0, esperando: esperandoPor[e.id] ?? 0 })),
  ];
  const naEtapa = etapasComTodas.find((e) => e.id === filtro)!;
  const visiveis = (itens ?? []).filter((i) =>
    aba === "naoLidas" ? i.naoLidas > 0 : aba === "ia" ? i.iaLigada : aba === "equipe" ? !i.iaLigada : true,
  );
  const esperando = (itens ?? []).filter((i) => i.naoLidas > 0);
  const contaAba = (a: Aba) => (itens ?? []).filter((i) => (a === "naoLidas" ? i.naoLidas > 0 : a === "ia" ? i.iaLigada : a === "equipe" ? !i.iaLigada : true)).length;
  const c = aberta?.conversa;
  const pausada = Boolean(c?.iaPausadaAte && new Date(c.iaPausadaAte) > new Date());

  const rotuloIa = !c?.iaLigada ? "Equipe atendendo" : parada ? "IA desligada" : pausada ? "IA pausada" : "IA atendendo";

  // Mensagens agrupadas por dia, como no WhatsApp.
  const porDia: { dia: string; mensagens: Mensagem[] }[] = [];
  for (const m of aberta?.mensagens ?? []) {
    const dia = rotuloDia(m.criadoEm);
    if (porDia.at(-1)?.dia === dia) porDia.at(-1)!.mensagens.push(m);
    else porDia.push({ dia, mensagens: [m] });
  }

  return (
    <div>
      <PageHeader
        title="Conversas"
        actions={
          <>
            <button type="button" onClick={() => setAjustes(true)} className="topo-pilula inline-flex min-h-11 items-center gap-2 px-5 text-[15px] font-medium">
              <Bot className="size-4" aria-hidden /> Atendente com IA
            </button>
            <button type="button" onClick={() => setConexaoAberta(true)} className={whatsapp ? "topo-pilula inline-flex min-h-11 items-center gap-2 px-5 text-[15px] font-medium" : "btn-tinta gap-2"}>
              {whatsapp ? <span className="size-2 rounded-full bg-emerald-500" aria-hidden /> : <QrCode className="size-4" aria-hidden />}
              {whatsapp ? "WhatsApp conectado" : "Conectar WhatsApp"}
            </button>
          </>
        }
      />

      {parada ? (
        <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-[22px] bg-[color-mix(in_srgb,var(--pop)_28%,var(--surface))] px-5 py-3 text-[15px]">
          <span>{IA_PARADA[parada]}</span>
          {parada === "SEM_IA" ? null : (
            <button type="button" onClick={() => setAjustes(true)} className="min-h-11 font-medium underline underline-offset-4">
              {parada === "SEM_CHAVE" ? "Salvar a chave" : "Ligar a IA"}
            </button>
          )}
        </div>
      ) : null}

      <div ref={caixa} className={cn("grid overflow-hidden rounded-[28px] bg-surface md:grid-cols-[92px_312px_minmax(0,1fr)]", c?.cliente && "xl:grid-cols-[92px_312px_minmax(0,1fr)_264px]")}>
        {/* Etapas, como os setores do Pulso */}
        <nav aria-label="Etapas" className="hidden flex-col items-center gap-1 overflow-y-auto border-r border-concreto/10 py-3 md:flex">
          {etapasComTodas.map((e) => {
            const Icone = ICONE_ETAPA[e.id];
            const ativa = filtro === e.id;
            return (
              <button key={e.id} type="button" onClick={() => setFiltro(e.id)} className="group flex w-full flex-col items-center gap-1 px-1 py-1.5" aria-pressed={ativa}>
                <span
                  className={cn(
                    "relative grid size-11 place-items-center rounded-full transition-colors",
                    ativa ? "bg-foreground text-background" : "bg-[var(--trilho)] text-aco group-hover:text-concreto",
                  )}
                >
                  <Icone className="size-5" aria-hidden />
                  {e.esperando ? (
                    <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-5 text-white">{e.esperando}</span>
                  ) : null}
                </span>
                <span className={cn("whitespace-nowrap text-[11px] leading-tight", ativa ? "font-semibold text-concreto" : "text-aco")}>
                  {e.nome} <span className="tabular-nums opacity-60">{e.n}</span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Lista */}
        <aside className={cn("flex min-h-0 min-w-0 flex-col border-concreto/10 md:border-r", abertaId && "hidden md:flex")}>
          <div className="px-5 pb-1 pt-5">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-[17px] font-medium tracking-[-0.015em]">{naEtapa.id === "TODAS" ? "Todas as conversas" : naEtapa.nome}</span>
              <span className="text-sm text-aco">
                {esperando.length ? `${esperando.length} esperando` : "Em dia"}
              </span>
            </span>
          </div>
          {/* Etapas no celular */}
          <div className="flex gap-0.5 overflow-x-auto px-3 pt-2 [scrollbar-width:none] md:hidden">
            {etapasComTodas.map((e) => (
              <button key={e.id} type="button" onClick={() => setFiltro(e.id)} className={cn("min-h-10 shrink-0 rounded-full px-3 text-sm", filtro === e.id ? "bg-foreground font-medium text-background" : "text-aco")}>
                {e.nome} <span className="opacity-70">{e.n}</span>
              </button>
            ))}
          </div>
          <div className="px-3 pt-3">
            <label className="flex items-center gap-2 rounded-full bg-[var(--trilho)] px-4 py-2.5">
              <Search className="size-4 text-aco" aria-hidden />
              <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nome ou telefone" className="busca-lisa w-full bg-transparent text-sm outline-none" />
            </label>
          </div>
          <div className="flex gap-0.5 overflow-x-auto border-b border-concreto/10 px-3 py-2.5 text-sm [scrollbar-width:none]" role="tablist">
            {ABAS.map((a) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={aba === a.id}
                onClick={() => setAba(a.id)}
                className={cn("flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5", aba === a.id ? "bg-foreground font-medium text-background" : "text-aco hover:text-concreto")}
              >
                {a.nome}
                <span className="text-xs tabular-nums opacity-70">{contaAba(a.id)}</span>
              </button>
            ))}
          </div>
          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
            {itens === null ? <li className="p-4 text-sm text-aco">Carregando…</li> : null}
            {itens !== null && visiveis.length === 0 ? (
              <li className="p-8 text-center text-sm text-aco">
                <Inbox className="mx-auto mb-2 size-6" aria-hidden />
                Nenhuma conversa aqui. Quando alguém chamar no WhatsApp, aparece nesta lista.
              </li>
            ) : null}
            {visiveis.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => abrir(i)}
                  className={cn(
                    "flex w-full gap-3 rounded-[20px] px-3 py-3 text-left transition-colors",
                    abertaId === i.id ? "bg-[var(--trilho)]" : "linha-folha",
                  )}
                >
                  <AvatarIniciais nome={i.nome ?? "?"} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold">{i.nome ?? telefoneBonito(i.telefone)}</span>
                      {i.naoLidas ? (
                        <span className="shrink-0 rounded-full bg-[color-mix(in_srgb,#dc2626_14%,var(--surface))] px-1.5 text-[11px] font-medium text-[color-mix(in_srgb,#dc2626_70%,var(--foreground))]">{espera(i.ultimaMensagemEm)}</span>
                      ) : (
                        <span className="shrink-0 text-xs text-aco">{quando(i.ultimaMensagemEm)}</span>
                      )}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className={cn("truncate text-sm", i.naoLidas ? "font-semibold text-concreto" : "text-aco")}>{i.ultimaPrevia}</span>
                      {i.naoLidas ? (
                        <span className="ml-auto grid min-w-5 shrink-0 place-items-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-5 text-white">{i.naoLidas}</span>
                      ) : null}
                    </span>
                    <span className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium">
                      {i.iaLigada ? (
                        <span className="inline-flex items-center gap-1 text-luz-servico"><Bot className="size-3" aria-hidden /> IA</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-aco"><Users className="size-3" aria-hidden /> Equipe</span>
                      )}
                      <span className={cn("rounded-full px-2 py-px", TOM_ETAPA[i.etapa])}>{ETAPAS.find((e) => e.id === i.etapa)?.nome}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* Conversa */}
        <section className={cn("flex min-h-[70dvh] min-w-0 flex-col md:min-h-0", !abertaId && "hidden md:flex")}>
          {!c ? (
            <div className="m-auto max-w-sm p-8 text-center">
              <p className="text-[26px] leading-tight tracking-[-0.04em]">{esperando.length ? (esperando.length === 1 ? "Uma pessoa esperando você" : `${esperando.length} pessoas esperando você`) : "Tudo respondido"}</p>
              {esperando.length ? (
                <button type="button" onClick={() => abrir(esperando.at(-1)!)} className="btn-tinta mt-5">
                  Abrir quem espera há mais tempo
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-center gap-3 border-b border-concreto/10 px-5 py-3">
                <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-concreto/[0.05] md:hidden" aria-label="Voltar" onClick={() => { setAbertaId(null); setAberta(null); }}>
                  <ArrowLeft className="size-4" aria-hidden />
                </button>
                <AvatarIniciais nome={c.nome ?? "?"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.nome ?? telefoneBonito(c.telefone)}</p>
                  <p className="truncate text-sm tabular-nums text-aco">{telefoneBonito(c.telefone)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="relative">
                    <span className="sr-only">Etapa</span>
                    <select
                      value={c.etapa}
                      onChange={(e) => void ajustar({ etapa: e.target.value as Etapa })}
                      className={cn("min-h-10 cursor-pointer appearance-none rounded-full border-0 py-1 pl-4 pr-9 text-sm font-medium", TOM_ETAPA[c.etapa])}
                    >
                      {ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2" aria-hidden />
                  </label>
                  <button
                    type="button"
                    onClick={() => (parada && c.iaLigada ? setAjustes(true) : void ajustar({ iaLigada: !c.iaLigada }))}
                    className={cn(
                      "inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
                      c.iaLigada && !parada ? "bg-[var(--noite)] text-white" : "bg-[var(--trilho)]",
                    )}
                    aria-pressed={c.iaLigada}
                    title={rotuloIa}
                  >
                    {c.iaLigada ? <Bot className="size-4" aria-hidden /> : <Hand className="size-4" aria-hidden />}
                    <span className={c.cliente ? "xl:max-[1700px]:sr-only" : undefined}>{rotuloIa}</span>
                  </button>
                  {c.cliente ? (
                    <button type="button" onClick={() => setInfoAberta(true)} aria-label="Ver o cliente" className="grid size-10 place-items-center rounded-full bg-[var(--trilho)] xl:hidden">
                      <UserRound className="size-4" aria-hidden />
                    </button>
                  ) : null}
                </div>
              </header>

              <div ref={rolagem} onLoadCapture={(e) => {
                  // Foto que acabou de carregar empurra a conversa: continua no fim.
                  const el = e.currentTarget;
                  if (el.scrollHeight - el.scrollTop - el.clientHeight < 420) el.scrollTop = el.scrollHeight;
                }} className="min-h-0 flex-1 overflow-y-auto bg-[color-mix(in_srgb,var(--trilho)_55%,var(--surface))] px-4 py-5 sm:px-6">
                {aberta && porDia.length === 0 ? <p className="grid h-full place-items-center text-center text-[15px] text-aco">Primeira mensagem pra {(c.nome ?? "essa pessoa").split(" ")[0]}</p> : null}
                {porDia.map((g) => (
                  <div key={g.dia} className="space-y-2">
                    <div className="flex justify-center py-2">
                      <span className="text-sm text-aco">{g.dia}</span>
                    </div>
                    {g.mensagens.map((m) =>
                      m.direcao === "NOTA" ? (
                        <div key={m.id} className="mx-auto flex max-w-md items-start gap-2 rounded-[18px] bg-[color-mix(in_srgb,var(--pop)_28%,var(--surface))] px-4 py-2.5 text-sm">
                          <StickyNote className="mt-px size-3.5 shrink-0" aria-hidden />
                          <span>
                            <strong className="font-semibold">{m.autor === "IA" ? "IA" : (m.autorNome ?? "Equipe")}</strong> · {m.texto}
                          </span>
                        </div>
                      ) : (
                        <div key={m.id} className={cn("flex", m.direcao === "SAIDA" ? "justify-end" : "justify-start")}>
                          <div
                            className={cn(
                              "max-w-[78%] whitespace-pre-wrap rounded-[22px] px-4 py-2.5 text-[15px] leading-snug",
                              m.direcao === "SAIDA" ? "rounded-br-lg bg-[var(--noite)] text-white" : "rounded-bl-lg bg-surface",
                            )}
                          >
                            {m.direcao === "SAIDA" ? (
                              <span className="mb-0.5 flex items-center gap-1 text-xs text-white/75">
                                {m.autor === "IA" ? <Bot className="size-3.5" aria-hidden /> : null}
                                {m.autor === "IA" ? "IA" : (m.autorNome ?? "Equipe")}
                              </span>
                            ) : null}
                            <ConteudoMensagem m={m} src={`/api/tenant/conversas/midia?tenant=${encodeURIComponent(tenant)}&id=${encodeURIComponent(m.id)}`} />
                            <span className={cn("mt-1 flex items-center justify-end gap-1 text-[11px]", m.direcao === "SAIDA" ? "text-white/75" : "text-aco")}>
                              {hora(m.criadoEm)}
                              {m.direcao === "SAIDA" ? (
                                m.enviada ? <CheckCheck className="size-3.5" aria-label="Enviada" /> : <span className="rounded-full bg-[var(--pop)] px-1.5 text-[#1d1d1f]">não saiu</span>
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
                className={cn("border-t border-concreto/10 px-4 pb-4 pt-3", nota && "bg-[color-mix(in_srgb,var(--pop)_18%,var(--surface))]")}
                onSubmit={(e) => {
                  e.preventDefault();
                  void enviar();
                }}
              >
                <div className="mb-2 flex items-center gap-1 text-sm">
                  <button type="button" onClick={() => setNota(false)} className={cn("inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5", !nota ? "bg-[var(--trilho)] font-medium" : "text-aco")}>
                    <MessageCircle className="size-3.5" aria-hidden /> Responder
                  </button>
                  <button type="button" onClick={() => setNota(true)} className={cn("inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5", nota ? "bg-[var(--pop)] font-medium text-[#1d1d1f]" : "text-aco")}>
                    <StickyNote className="size-3.5" aria-hidden /> Nota interna
                  </button>
                  <span className="ml-auto hidden truncate pl-2 text-xs text-aco sm:block">
                    {nota ? "Só a equipe vê" : !whatsapp ? "Sai quando o WhatsApp conectar" : c.iaLigada && !pausada ? "Se você responder, a IA pausa 12 h aqui" : "Conversa com a equipe"}
                  </span>
                </div>
                {arquivo && !nota ? (
                  <p className="mb-2 inline-flex max-w-full items-center gap-2 rounded-full bg-[var(--trilho)] py-1 pl-4 pr-1 text-sm">
                    <span className="truncate">{arquivo.name}</span>
                    <button type="button" onClick={() => setArquivo(null)} aria-label="Tirar o arquivo" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-surface">
                      <X className="size-4" aria-hidden />
                    </button>
                  </p>
                ) : null}
                {gravando ? <GravarAudio enviando={enviando} aoCancelar={() => setGravando(false)} aoEnviar={async (f) => { if (await enviarArquivo(f, "")) setGravando(false); }} /> : null}
                <div className={cn("flex items-end gap-2", gravando && "hidden")}>
                  {nota ? null : (
                    <>
                      <input ref={seletor} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => { escolher(e.target.files?.[0]); e.target.value = ""; }} />
                      <button type="button" onClick={() => seletor.current?.click()} aria-label="Mandar foto ou PDF" title="Foto ou PDF" className="grid size-11 shrink-0 place-items-center rounded-full text-aco transition-colors hover:bg-[var(--trilho)] hover:text-foreground">
                        <Paperclip className="size-5" aria-hidden />
                      </button>
                    </>
                  )}
                  <textarea
                    onPaste={(e) => {
                      const colado = [...e.clipboardData.files][0];
                      if (colado) {
                        e.preventDefault();
                        escolher(colado);
                      }
                    }}
                    ref={campoTexto}
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void enviar();
                      }
                    }}
                    rows={1}
                    placeholder={arquivo && !nota ? "Legenda (se quiser)" : nota ? "Nota interna: o cliente não vê" : "Escreva a resposta"}
                    className="max-h-40 min-h-11 flex-1 resize-none rounded-[22px] border border-concreto/10 bg-surface px-5 py-2.5 text-[15px] outline-none [field-sizing:content] focus:border-concreto/25"
                  />
                  {!nota && !texto.trim() && !arquivo ? (
                    <button type="button" onClick={() => setGravando(true)} aria-label="Gravar áudio" title="Gravar áudio" className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background">
                      <Mic className="size-[18px]" aria-hidden />
                    </button>
                  ) : <button
                    type="submit"
                    disabled={enviando || (!texto.trim() && !(arquivo && !nota))}
                    aria-label={nota ? "Salvar nota" : "Enviar"}
                    className={cn("grid size-11 shrink-0 place-items-center rounded-full transition-opacity disabled:opacity-40", nota ? "bg-[var(--pop)] text-[#1d1d1f]" : "bg-foreground text-background")}
                  >
                    {nota ? <StickyNote className="size-4" aria-hidden /> : <Send className="size-4" aria-hidden />}
                  </button>}
                </div>
              </form>
            </>
          )}
        </section>

        {c?.cliente ? (
          <aside aria-label="Cliente" className="hidden min-h-0 overflow-y-auto border-l border-concreto/10 p-5 xl:block">
            <ClienteDaConversa key={c.id} conversaId={c.id} nome={c.cliente.nome} tenant={tenant} link={`${linkCliente}${c.cliente.id}`} />
          </aside>
        ) : null}
      </div>

      {c?.cliente ? (
        <Sheet open={infoAberta} onClose={() => setInfoAberta(false)} title="Cliente">
          <ClienteDaConversa key={c.id} conversaId={c.id} nome={c.cliente.nome} tenant={tenant} link={`${linkCliente}${c.cliente.id}`} />
        </Sheet>
      ) : null}
      <IaAjustes tenant={tenant} aberto={ajustes} aoFechar={() => { setAjustes(false); void carregarLista(); }} />
      <Sheet open={conexaoAberta} onClose={() => setConexaoAberta(false)} title="WhatsApp">
        <WhatsappConexao tenant={tenant} onMudou={setWhatsapp} />
      </Sheet>
    </div>
  );
}

const ROTULO_MIDIA = { AUDIO: "Áudio", FOTO: "Foto", VIDEO: "Vídeo", DOCUMENTO: "Documento", FIGURINHA: "Figurinha" } as const;

/** Texto da mensagem; áudio com player e transcrição, foto, vídeo e documento. */
export function ConteudoMensagem({ m, src }: { m: Pick<Mensagem, "texto" | "midiaTipo" | "midiaMime" | "temArquivo">; src: string }) {
  if (!m.midiaTipo) return <>{m.texto}</>;
  const daEquipe = !m.texto.startsWith("[áudio] ") && m.midiaTipo === "AUDIO";
  // Tira o rótulo "[áudio]" / "[foto]" do começo: o selo já diz o que é.
  const resto = m.texto.replace(/^\[[^\]]*\]\s*/, "").replace(/^\(arquivo grande demais, veja no celular\)$/, "");
  const semTranscricao = m.midiaTipo === "AUDIO" && m.texto.startsWith("[áudio sem transcrição]");
  const Icone = { AUDIO: Mic, FOTO: ImageIcon, VIDEO: Video, DOCUMENTO: FileText, FIGURINHA: ImageIcon }[m.midiaTipo];
  return (
    <span className="block space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-semibold opacity-80">
        <Icone className="size-3.5" aria-hidden />
        {ROTULO_MIDIA[m.midiaTipo]}
        {m.midiaTipo === "AUDIO" && !semTranscricao && !daEquipe ? " · transcrito" : ""}
      </span>
      {m.temArquivo && m.midiaTipo === "AUDIO" ? <PlayerAudio src={src} mime={m.midiaMime} /> : null}
      {m.temArquivo && (m.midiaTipo === "FOTO" || m.midiaTipo === "FIGURINHA") ? (
        <a href={src} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="Foto enviada" loading="lazy" className={cn("rounded-lg object-cover", m.midiaTipo === "FIGURINHA" ? "size-28" : "max-h-72 w-64 max-w-full")} />
        </a>
      ) : null}
      {m.temArquivo && m.midiaTipo === "VIDEO" ? <video controls preload="none" src={src} className="max-h-72 w-64 max-w-full rounded-lg" /> : null}
      {m.temArquivo && m.midiaTipo === "DOCUMENTO" ? (
        <a href={src} target="_blank" rel="noreferrer" className="underline">
          Abrir documento
        </a>
      ) : null}
      {semTranscricao ? <span className="block text-sm italic opacity-80">Sem transcrição (a IA precisa de chave OpenAI ou Gemini)</span> : resto ? <span className="block">{resto}</span> : null}
    </span>
  );
}

/** Player de áudio. Navegador que não toca o formato (ex.: OGG no Safari antigo) ganha o link para baixar. */
function PlayerAudio({ src, mime }: { src: string; mime: string | null }) {
  const [toca] = useState(() => {
    if (typeof document === "undefined" || !mime) return true;
    const tipo = mime === "audio/ogg" ? 'audio/ogg; codecs="opus"' : mime;
    return document.createElement("audio").canPlayType(tipo) !== "";
  });
  if (!toca) {
    return (
      <a href={src} download className="inline-flex items-center gap-1.5 rounded-full bg-concreto/[0.06] px-3 py-1.5 text-sm font-medium underline-offset-2 hover:underline">
        <Mic className="size-3.5" aria-hidden /> Baixar o áudio (este navegador não toca esse formato)
      </a>
    );
  }
  return (
    <audio controls preload="metadata" className="h-10 w-64 max-w-full">
      <source src={src} type={mime ?? undefined} />
    </audio>
  );
}
