"use client";

import {
  buscarNoPainel,
  registrarBuscaSemResultado,
  type BuscaPainelEntidades,
  type BuscaPainelResposta,
} from "@/actions/tenant/busca";
import { buscarFuncoes, funcoesProximas } from "@/lib/busca-funcoes";
import { formatarMoeda } from "@/lib/format";
import { resolveTenantHref } from "@/lib/tenant-href";
import { Scissors, Search, Sparkles, User, UserRound, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Resultado = {
  chave: string;
  titulo: ReactNode;
  descricao?: ReactNode;
  href: string;
  icone?: ReactNode;
};

/** Abriu um resultado e voltou em menos disso: a busca não resolveu. */
const VOLTA_RAPIDA_MS = 5000;

const VAZIO: BuscaPainelEntidades = { servicos: [], profissionais: [], clientes: [], respostas: [] };

function resultadoDaResposta(r: BuscaPainelResposta): Resultado {
  if (r.tipo === "comissoes") {
    return {
      chave: "r-comissoes",
      icone: <Sparkles className="size-4 shrink-0 text-muted" aria-hidden />,
      titulo: "Comissão de cada profissional este mês",
      descricao: (
        <span className="mt-1 block space-y-0.5">
          {r.profissionais.map((p) => (
            <span key={p.id} className="flex justify-between gap-3 text-sm">
              <span className="truncate text-foreground">{p.nome}</span>
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold text-foreground">{formatarMoeda(p.comissao)}</span>
                <span className="text-muted"> · faturou {formatarMoeda(p.faturou)}</span>
              </span>
            </span>
          ))}
        </span>
      ),
      href: "/configuracoes?tab=custa",
    };
  }
  if (r.tipo === "sobrou") {
    return {
      chave: "r-sobrou",
      icone: <Sparkles className="size-4 shrink-0 text-muted" aria-hidden />,
      titulo: `Sobrou no mês: ${formatarMoeda(r.valor)}`,
      descricao: `${formatarMoeda(r.receita)} de receita − ${formatarMoeda(r.despesas)} de comissões, contas e despesas`,
      href: "/financeiro",
    };
  }
  return {
    chave: "r-sumidos",
    icone: <Sparkles className="size-4 shrink-0 text-muted" aria-hidden />,
    titulo:
      r.total === 0
        ? `Nenhum cliente sem vir há ${r.dias}+ dias`
        : `${r.total} ${r.total === 1 ? "cliente" : "clientes"} sem vir há ${r.dias}+ dias`,
    descricao: r.total === 0 ? "Todo mundo voltou. Boa!" : "Abrir a lista e chamar no WhatsApp",
    href: "/clientes?aba=sumidos",
  };
}

/**
 * Lupa do topo do painel (Ctrl/Cmd+K): devolve resposta ou ação, não só
 * página. Acha funções pelo jeito que o dono fala ("aluguel", "a que horas
 * abre"), serviços, profissionais e clientes pelo nome, e responde perguntas
 * ("quanto sobrou", "comissão do barbeiro", "sumidos") na própria lista.
 */
export function BuscaPainel({ tenantSlug, basePath }: { tenantSlug: string; basePath: string }) {
  const router = useRouter();
  const [aberta, setAberta] = useState(false);
  const [texto, setTexto] = useState("");
  const [entidades, setEntidades] = useState<BuscaPainelEntidades>(VAZIO);
  /** Texto cujas entidades já chegaram do servidor. */
  const [buscado, setBuscado] = useState("");
  const [, startBusca] = useTransition();
  const [ativo, setAtivo] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const registrados = useRef(new Set<string>());
  const ultimoClique = useRef<{ termo: string; em: number } | null>(null);

  function registrar(termo: string) {
    const chave = termo.trim().toLowerCase();
    if (chave.length < 2 || registrados.current.has(chave)) return;
    registrados.current.add(chave);
    void registrarBuscaSemResultado(tenantSlug, termo).catch(() => {});
  }

  function voltouRapido() {
    const clique = ultimoClique.current;
    ultimoClique.current = null;
    if (clique && Date.now() - clique.em < VOLTA_RAPIDA_MS) registrar(clique.termo);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        abrir();
      } else if (e.key === "Escape") {
        setAberta(false);
      }
    }
    // Botão "voltar" logo depois de abrir um resultado.
    function onPop() {
      voltouRapido();
    }
    document.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function abrir() {
    // Reabriu a busca logo depois de abrir um resultado: também não resolveu.
    voltouRapido();
    setAberta(true);
  }

  useEffect(() => {
    if (aberta) requestAnimationFrame(() => inputRef.current?.focus());
  }, [aberta]);

  useEffect(() => {
    const q = texto.trim();
    if (q.length < 2) return;
    const t = setTimeout(() => {
      startBusca(async () => {
        const r = await buscarNoPainel(tenantSlug, q).catch(() => VAZIO);
        setEntidades(r);
        setBuscado(q);
      });
    }, 250);
    return () => clearTimeout(t);
  }, [texto, tenantSlug]);

  const q = texto.trim();
  // Abaixo de 2 letras não vale o que veio da última busca.
  const ents = q.length >= 2 ? entidades : VAZIO;
  const funcoes = useMemo(() => buscarFuncoes(texto), [texto]);
  const resultados: Resultado[] = [
    ...ents.respostas.map(resultadoDaResposta),
    ...ents.servicos.map((s) => ({
      chave: `s-${s.id}`,
      icone: <Scissors className="size-4 shrink-0 text-muted" aria-hidden />,
      titulo: `Editar ${s.nome} · ${s.preco > 0 ? formatarMoeda(s.preco) : "preço a definir"}`,
      descricao: "Abre direto no preço",
      href: `/catalogo/servicos/${s.id}/editar?campo=preco`,
    })),
    ...ents.profissionais.map((p) => ({
      chave: `p-${p.id}`,
      icone: <UserRound className="size-4 shrink-0 text-muted" aria-hidden />,
      titulo: p.nome,
      descricao: `Faturou ${formatarMoeda(p.faturou)} · comissão ${formatarMoeda(p.comissao)} este mês`,
      href: "/profissionais",
    })),
    ...funcoes.map((f) => ({ chave: `f-${f.id}`, titulo: f.titulo, descricao: f.descricao, href: f.href })),
    ...ents.clientes.map((c) => ({
      chave: `c-${c.id}`,
      icone: <User className="size-4 shrink-0 text-muted" aria-hidden />,
      titulo: c.nome,
      descricao: c.telefone,
      href: `/clientes/${encodeURIComponent(c.id)}`,
    })),
  ];

  const semResultado = q.length >= 2 && buscado === q && resultados.length === 0;
  const talvez = useMemo(() => (semResultado ? funcoesProximas(q) : []), [semResultado, q]);
  const lista: Resultado[] = semResultado
    ? talvez.map((f) => ({ chave: `t-${f.id}`, titulo: f.titulo, descricao: f.descricao, href: f.href }))
    : resultados;

  // Grava o termo quando o dono para de digitar sem achar nada.
  useEffect(() => {
    if (!semResultado) return;
    const t = setTimeout(() => registrar(q), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semResultado, q]);

  function ir(href: string) {
    if (q.length >= 2) ultimoClique.current = { termo: q, em: Date.now() };
    setAberta(false);
    setTexto("");
    router.push(resolveTenantHref(basePath, href));
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        aria-label="Buscar no painel (Ctrl+K)"
        title="Buscar (Ctrl+K)"
        className="topo-pilula flex h-11 min-w-11 items-center justify-center gap-2 text-sm text-muted hover:text-foreground md:px-4 lg:min-w-52 lg:justify-start"
      >
        <Search className="size-4" aria-hidden />
        <span className="hidden md:inline">Buscar</span>
        <kbd className="ml-auto hidden rounded-md bg-foreground/[0.06] px-1.5 py-0.5 font-sans text-[11px] lg:inline">Ctrl K</kbd>
      </button>
      {aberta && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-[220] flex items-start justify-center p-4 pt-[10vh]" data-busca-painel>
              <button type="button" aria-label="Fechar busca" className="absolute inset-0 bg-black/40" onClick={() => setAberta(false)} />
              <div role="dialog" aria-modal="true" aria-label="Buscar no painel" className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
                <div className="flex items-center gap-2 border-b border-border px-4">
                  <Search className="size-5 text-muted" aria-hidden />
                  <input
                    ref={inputRef}
                    value={texto}
                    onChange={(e) => {
                      setTexto(e.target.value);
                      setAtivo(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setAtivo((a) => Math.min(a + 1, lista.length - 1));
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setAtivo((a) => Math.max(a - 1, 0));
                      } else if (e.key === "Enter" && lista[ativo]) {
                        ir(lista[ativo].href);
                      }
                    }}
                    placeholder="Pergunte ou busque. Ex.: quanto sobrou, corte, comissão"
                    aria-label="Buscar função, serviço, profissional ou cliente"
                    className="h-14 flex-1 bg-transparent text-base text-foreground outline-none"
                  />
                  <button type="button" onClick={() => setAberta(false)} aria-label="Fechar" className="text-muted">
                    <X className="size-5" />
                  </button>
                </div>
                <ul role="listbox" aria-label="Resultados" className="max-h-[60vh] overflow-y-auto py-1">
                  {semResultado ? (
                    <li className="px-4 pb-1 pt-3 text-sm text-muted">Não achei “{q}”. Talvez:</li>
                  ) : null}
                  {lista.map((r, i) => (
                    <li key={r.chave}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={i === ativo}
                        onMouseEnter={() => setAtivo(i)}
                        onClick={() => ir(r.href)}
                        className={`flex w-full items-start gap-3 px-4 py-2.5 text-left ${i === ativo ? "bg-foreground/5" : ""}`}
                      >
                        {r.icone ? <span className="mt-1">{r.icone}</span> : null}
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-foreground">{r.titulo}</span>
                          {r.descricao ? (
                            <span className={`block text-sm text-muted ${typeof r.descricao === "string" ? "truncate" : ""}`}>
                              {r.descricao}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
