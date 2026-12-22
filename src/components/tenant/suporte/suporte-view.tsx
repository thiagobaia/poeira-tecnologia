"use client";

import { ArrowLeft, Check, CheckCheck, FileText, Paperclip, Plus, Send, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { EVENTO_ABRIR_SUPORTE, EVENTO_SUPORTE_LIDO } from "@/components/layout/tenant-sidebar";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { PageHeader } from "@/components/ui/page-header";
import { anexoEhFoto, urlDoAnexo } from "@/lib/chamados-ui";
import { cn } from "@/lib/cn";

type Mensagem = { id: string; autorTipo: "CLIENTE" | "ATENDENTE" | "SISTEMA"; autorNome: string; conteudo: string; anexos: string[]; criadoEm: string };
type Item = {
  id: string;
  titulo: string;
  status: string;
  criadoEm: string;
  nova: boolean;
  mensagens: { conteudo: string; criadoEm: string; autorTipo: string }[];
};
type Aberta = { chamado: { id: string; titulo: string; status: string; equipeLeuEm: string | null; atendente: { nome: string } | null }; mensagens: Mensagem[] };

const FUSO = { timeZone: "America/Sao_Paulo" } as const;
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { ...FUSO, day: "2-digit", month: "2-digit" });
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { ...FUSO, hour: "2-digit", minute: "2-digit" });
const rotuloDia = (iso: string) => {
  if (dia(iso) === dia(new Date().toISOString())) return "Hoje";
  if (dia(iso) === dia(new Date(Date.now() - 86_400_000).toISOString())) return "Ontem";
  return dia(iso);
};
const quando = (iso: string) => (rotuloDia(iso) === "Hoje" ? hora(iso) : rotuloDia(iso));

const ATALHOS = ["Meu WhatsApp não conecta", "Tenho uma dúvida de como usar", "Cobrança do meu plano", "Achei um erro"];
const MAX_ARQUIVOS = 3;

/** O que o dono precisa saber da conversa: de quem é a vez. */
function situacao(status: string, ultimoAutor?: string) {
  if (status === "FECHADO") return "Encerrada";
  if (status === "RESOLVIDO") return "Resolvida";
  return ultimoAutor === "ATENDENTE" ? "Respondida" : "Esperando a equipe";
}

/** Campo de escrever, com foto e PDF. Colar um print também anexa. */
function Escrever({ enviando, aoEnviar, inicial = "", grande = false }: { enviando: boolean; aoEnviar: (texto: string, arquivos: File[]) => Promise<boolean>; inicial?: string; grande?: boolean }) {
  const [texto, setTexto] = useState(inicial);
  const [arquivos, setArquivos] = useState<File[]>([]);
  const seletor = useRef<HTMLInputElement>(null);

  function juntar(novos: File[]) {
    const bons = novos.filter((f) => /^image\/(jpeg|png|webp)$|^application\/pdf$/.test(f.type));
    if (bons.length < novos.length) toast.error("Mande foto (JPG, PNG, WEBP) ou PDF.");
    const leves = bons.filter((f) => f.size <= 8 * 1024 * 1024);
    if (leves.length < bons.length) toast.error("Arquivo grande demais: o limite é 8 MB.");
    if (arquivos.length + leves.length > MAX_ARQUIVOS) toast.error(`Mande até ${MAX_ARQUIVOS} arquivos por vez.`);
    setArquivos([...arquivos, ...leves].slice(0, MAX_ARQUIVOS));
  }

  async function enviar() {
    if (enviando || (!texto.trim() && !arquivos.length)) return;
    if (await aoEnviar(texto.trim(), arquivos)) {
      setTexto("");
      setArquivos([]);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void enviar();
      }}
      className="rounded-[26px] bg-[var(--trilho)] p-2 text-left"
    >
      {arquivos.length ? (
        <ul className="flex flex-wrap gap-2 px-2 pb-1 pt-2">
          {arquivos.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex max-w-full items-center gap-2 rounded-full bg-surface py-1 pl-3 pr-1 text-sm">
              <span className="max-w-44 truncate">{f.name}</span>
              <button type="button" onClick={() => setArquivos(arquivos.filter((_, j) => j !== i))} aria-label={`Tirar ${f.name}`} className="grid size-8 place-items-center rounded-full hover:bg-[var(--trilho)]">
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex items-end gap-1">
        <input
          ref={seletor}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => {
            juntar([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        <button type="button" onClick={() => seletor.current?.click()} aria-label="Anexar foto ou PDF" className="grid size-11 shrink-0 place-items-center rounded-full text-aco hover:bg-surface hover:text-foreground">
          <Paperclip className="size-5" aria-hidden />
        </button>
        <textarea
          ref={(el) => {
            // Veio de um atalho: já dá para continuar a frase.
            if (!el || !inicial || el.dataset.pronto) return;
            el.dataset.pronto = "1";
            el.focus();
            el.setSelectionRange(el.value.length, el.value.length);
          }}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onPaste={(e) => {
            const colados = [...e.clipboardData.files];
            if (colados.length) {
              e.preventDefault();
              juntar(colados);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void enviar();
            }
          }}
          rows={grande ? 3 : 1}
          maxLength={5000}
          aria-label="Mensagem para o suporte"
          placeholder={grande ? "Conte o que aconteceu. Pode colar um print aqui." : "Escreva para a equipe"}
          className="busca-lisa max-h-48 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-base outline-none [field-sizing:content]"
        />
        <button type="submit" disabled={enviando || (!texto.trim() && !arquivos.length)} aria-label="Enviar" className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background transition-opacity disabled:opacity-35">
          <Send className="size-[18px]" aria-hidden />
        </button>
      </div>
    </form>
  );
}

function Anexos({ chamadoId, m }: { chamadoId: string; m: Mensagem }) {
  if (!m.anexos.length) return null;
  return (
    <span className="mb-1.5 flex flex-wrap gap-2">
      {m.anexos.map((a, n) => {
        const url = urlDoAnexo(chamadoId, m.id, m.anexos, n);
        return (
          <a key={a} href={url} target="_blank" rel="noreferrer" className={anexoEhFoto(a) ? "block" : "inline-flex items-center gap-2 underline underline-offset-4"}>
            {anexoEhFoto(a) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt="Foto enviada" loading="lazy" className="max-h-64 max-w-full rounded-2xl object-cover" />
            ) : (
              <>
                <FileText className="size-4" aria-hidden /> Abrir PDF
              </>
            )}
          </a>
        );
      })}
    </span>
  );
}

export function SuporteView({ abrirId }: { abrirId: string | null }) {
  const [itens, setItens] = useState<Item[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [id, setId] = useState<string | null>(abrirId);
  const [nova, setNova] = useState(false);
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [atalho, setAtalho] = useState("");
  const rolagem = useRef<HTMLDivElement>(null);
  const atual = useRef(id);
  const vista = useRef("");
  useEffect(() => {
    atual.current = id;
  }, [id]);

  const carregarLista = useCallback(async () => {
    const r = await fetch("/api/chamados", { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return setFalhou(true);
    setFalhou(false);
    setItens((await r.json()).chamados ?? []);
  }, []);

  const carregarAberta = useCallback(async (qual: string) => {
    const r = await fetch(`/api/chamados/${encodeURIComponent(qual)}/mensagens`, { cache: "no-store" }).catch(() => null);
    if (atual.current !== qual) return;
    if (r?.status === 404) return setId(null);
    if (!r?.ok) return;
    const j = (await r.json()) as Aberta;
    if (atual.current !== qual) return;
    setAberta(j);
    const fim = j.mensagens.at(-1);
    setItens((l) => l?.map((x) => (x.id === qual ? { ...x, nova: false, status: j.chamado.status, mensagens: fim ? [fim] : x.mensagens } : x)) ?? l);
    const ultimaId = j.mensagens.at(-1)?.id ?? "";
    if (vista.current !== ultimaId) {
      vista.current = ultimaId;
      window.dispatchEvent(new Event(EVENTO_SUPORTE_LIDO));
    }
  }, []);

  useEffect(() => {
    const p = setTimeout(() => void carregarLista(), 0);
    const t = setInterval(() => !document.hidden && void carregarLista(), 12_000);
    return () => {
      clearTimeout(p);
      clearInterval(t);
    };
  }, [carregarLista]);

  useEffect(() => {
    if (!id) return;
    const p = setTimeout(() => void carregarAberta(id), 0);
    const t = setInterval(() => !document.hidden && void carregarAberta(id), 4000);
    return () => {
      clearTimeout(p);
      clearInterval(t);
    };
  }, [id, carregarAberta]);

  const ultima = aberta?.mensagens.at(-1);
  useEffect(() => {
    if (rolagem.current) rolagem.current.scrollTop = rolagem.current.scrollHeight;
  }, [ultima?.id]);

  function abrir(qual: string | null) {
    if (qual !== id) setAberta(null);
    setNova(false);
    setId(qual);
  }

  function formulario(texto: string, arquivos: File[], campo: "descricao" | "conteudo") {
    const f = new FormData();
    f.set(campo, texto);
    arquivos.forEach((a) => f.append("arquivos", a));
    if (campo === "descricao") {
      f.set("versaoPainel", "painel");
      f.set("urlOrigem", window.location.href);
    }
    return f;
  }

  async function mandar(url: string, corpo: FormData) {
    setEnviando(true);
    const r = await fetch(url, { method: "POST", body: corpo }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setEnviando(false);
    if (r?.ok) return j;
    toast.error(j?.error ?? "Não deu para enviar. Tente de novo.");
    return null;
  }

  async function comecar(texto: string, arquivos: File[]) {
    const j = await mandar("/api/chamados", formulario(texto, arquivos, "descricao"));
    if (!j) return false;
    setAtalho("");
    abrir(j.chamado.id);
    await carregarLista();
    return true;
  }

  async function responder(texto: string, arquivos: File[]) {
    if (!id || !(await mandar(`/api/chamados/${id}/mensagens`, formulario(texto, arquivos, "conteudo")))) return false;
    await Promise.all([carregarAberta(id), carregarLista()]);
    return true;
  }

  const vazio = itens !== null && itens.length === 0;
  const escrevendoNova = nova || vazio;
  const c = aberta?.chamado;
  const porDia: { dia: string; mensagens: Mensagem[] }[] = [];
  for (const m of aberta?.mensagens ?? []) {
    const d = rotuloDia(m.criadoEm);
    if (porDia.at(-1)?.dia === d) porDia.at(-1)!.mensagens.push(m);
    else porDia.push({ dia: d, mensagens: [m] });
  }

  const novaConversa = (
    <div className="m-auto w-full max-w-xl px-5 py-10 text-center">
      <h2 className="text-[clamp(1.75rem,1.3rem+1.4vw,2.5rem)] font-normal leading-[1.08] tracking-[-0.045em]">Como a gente pode ajudar?</h2>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {ATALHOS.map((a) => (
          <button key={a} type="button" aria-pressed={atalho === a} onClick={() => setAtalho(a)} className="btn-suave">
            {a}
          </button>
        ))}
      </div>
      <div className="mt-6">
        <Escrever key={atalho} inicial={atalho ? `${atalho}. ` : ""} grande enviando={enviando} aoEnviar={comecar} />
      </div>
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Suporte"
        actions={
          <>
            <button type="button" onClick={() => window.dispatchEvent(new Event(EVENTO_ABRIR_SUPORTE))} className="topo-pilula inline-flex min-h-11 items-center gap-2 px-5 text-[15px] font-medium">
              <Sparkles className="size-4" aria-hidden /> Perguntar à IA
            </button>
            {!vazio && itens ? (
              <button type="button" onClick={() => { abrir(null); setNova(true); }} className="btn-tinta gap-2">
                <Plus className="size-4" aria-hidden /> Nova conversa
              </button>
            ) : null}
          </>
        }
      />

      {itens === null ? (
        <div className="cartao grid min-h-80 place-items-center text-aco">
          {falhou ? (
            <button type="button" onClick={() => void carregarLista()} className="btn-suave">Não carregou. Tentar de novo</button>
          ) : (
            "Carregando…"
          )}
        </div>
      ) : vazio ? (
        <div className="cartao flex min-h-[520px]">{novaConversa}</div>
      ) : (
        <div className="cartao grid overflow-hidden !p-0 md:h-[max(520px,calc(100dvh-230px))] md:grid-cols-[320px_minmax(0,1fr)]">
          <aside aria-label="Conversas com o suporte" className={cn("min-h-0 overflow-y-auto border-concreto/10 p-2 md:border-r", (id || escrevendoNova) && "hidden md:block")}>
            <ul className="space-y-0.5">
              {itens.map((i) => {
                const u = i.mensagens[0];
                return (
                  <li key={i.id}>
                    <button type="button" onClick={() => abrir(i.id)} aria-current={id === i.id || undefined} className={cn("w-full rounded-[20px] px-4 py-3.5 text-left", id === i.id ? "bg-[var(--trilho)]" : "linha-folha")}>
                      <span className="flex items-baseline justify-between gap-3">
                        <span className={cn("truncate text-base", i.nova ? "font-semibold" : "font-medium")}>{i.titulo}</span>
                        <span className="shrink-0 text-sm text-aco">{quando(u?.criadoEm ?? i.criadoEm)}</span>
                      </span>
                      <span className="mt-1 flex items-center justify-between gap-3 text-[15px] text-aco">
                        <span className="truncate">{i.nova ? "Resposta nova" : situacao(i.status, u?.autorTipo)}</span>
                        {i.nova ? <span className="size-2.5 shrink-0 rounded-full bg-red-600" aria-hidden /> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <section aria-label="Conversa" className={cn("flex min-h-[70dvh] min-w-0 flex-col md:min-h-0", !id && !escrevendoNova && "hidden md:flex")}>
            {escrevendoNova ? (
              <>
                <button type="button" onClick={() => setNova(false)} className="m-3 inline-flex min-h-11 items-center gap-2 self-start rounded-full px-3 text-[15px] md:hidden">
                  <ArrowLeft className="size-4" aria-hidden /> Conversas
                </button>
                {novaConversa}
              </>
            ) : !id ? (
              <p className="m-auto p-8 text-center text-[26px] leading-tight tracking-[-0.04em]">Escolha uma conversa</p>
            ) : (
              <>
                <header className="flex items-center gap-3 border-b border-concreto/10 px-4 py-3.5 sm:px-6">
                  <button type="button" onClick={() => abrir(null)} aria-label="Voltar" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-[var(--trilho)] md:hidden">
                    <ArrowLeft className="size-4" aria-hidden />
                  </button>
                  <AvatarIniciais nome={c?.atendente?.nome ?? "Equipe Suporte"} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[17px] font-medium tracking-[-0.015em]">{c?.titulo ?? "Carregando…"}</p>
                    <p className="truncate text-[15px] text-aco">
                      {c ? `${c.atendente?.nome ?? "Equipe de suporte"}, ${situacao(c.status, ultima?.autorTipo).toLowerCase()}` : ""}
                    </p>
                  </div>
                </header>

                <div ref={rolagem} onLoadCapture={(e) => {
                  // Foto que acabou de carregar empurra a conversa: continua no fim.
                  const el = e.currentTarget;
                  if (el.scrollHeight - el.scrollTop - el.clientHeight < 420) el.scrollTop = el.scrollHeight;
                }} aria-live="polite" className="min-h-0 flex-1 overflow-y-auto bg-[color-mix(in_srgb,var(--trilho)_55%,var(--surface))] px-4 py-5 sm:px-6">
                  {porDia.map((g) => (
                    <div key={g.dia} className="space-y-2">
                      <p className="py-2 text-center text-sm text-aco">{g.dia}</p>
                      {g.mensagens.map((m) =>
                        m.autorTipo === "SISTEMA" ? (
                          <p key={m.id} className="mx-auto max-w-md whitespace-pre-wrap py-1 text-center text-[15px] text-aco">{m.conteudo}</p>
                        ) : (
                          <div key={m.id} className={cn("mensagem-entra flex", m.autorTipo === "CLIENTE" ? "justify-end" : "justify-start")}>
                            <div className={cn("max-w-[82%] whitespace-pre-wrap break-words rounded-[22px] px-4 py-2.5 text-base leading-snug", m.autorTipo === "CLIENTE" ? "rounded-br-lg bg-[var(--noite)] text-white" : "rounded-bl-lg bg-surface")}>
                              {m.autorTipo === "ATENDENTE" ? <span className="mb-0.5 block text-sm font-medium text-aco">{m.autorNome}</span> : null}
                              <Anexos chamadoId={id} m={m} />
                              {m.conteudo}
                              <span className={cn("mt-1 flex items-center justify-end gap-1 text-xs", m.autorTipo === "CLIENTE" ? "text-white/75" : "text-aco")}>
                                {hora(m.criadoEm)}
                                {m.autorTipo !== "CLIENTE" ? null : c?.equipeLeuEm && c.equipeLeuEm >= m.criadoEm ? (
                                  <CheckCheck className="size-3.5" aria-label="A equipe viu" />
                                ) : (
                                  <Check className="size-3.5" aria-label="Enviada" />
                                )}
                              </span>
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  ))}
                </div>

                <div className="border-t border-concreto/10 p-3 sm:p-4">
                  {c?.status === "FECHADO" ? (
                    <div className="flex flex-wrap items-center justify-center gap-3 py-1 text-[15px] text-aco">
                      Conversa encerrada.
                      <button type="button" onClick={() => { abrir(null); setNova(true); }} className="btn-suave">Começar outra</button>
                    </div>
                  ) : (
                    <>
                      {c?.status === "RESOLVIDO" ? <p className="pb-2 text-center text-[15px] text-aco">Marcada como resolvida. Se ainda precisar, é só responder.</p> : null}
                      <Escrever key={id} enviando={enviando} aoEnviar={responder} />
                    </>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
