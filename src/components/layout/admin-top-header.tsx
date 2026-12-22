"use client";

import {
  marcarNotificacaoAdminLida,
  marcarTodasNotificacoesAdminLidas,
} from "@/actions/admin/notificacoes";
import { alternarTemaPanelStaff } from "@/actions/staff-preferencias";
import { uiDaAtividade } from "@/lib/admin-atividade-ui";
import type {
  NotificacaoAdminDTO,
  NotificacoesAdminPayload,
} from "@/lib/admin-notificacoes";
import { cn } from "@/lib/cn";
import {
  proximoTemaPanel,
  TEMA_PANEL_LABELS,
  type TemaPanel,
} from "@/lib/panel-theme";
import { tempoRelativo } from "@/lib/tempo-relativo";
import { Bell, CheckCheck, Gem, LogOut, Moon, Search, Sun } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { toast } from "sonner";

const INTERVALO_NOTIFICACOES_MS = 60_000;

type ResultadoBusca = {
  tipo: string;
  id: string;
  titulo: string;
  subtitulo: string;
  badge: string;
  href: string;
  icone: string;
};

type AdminTopHeaderProps = {
  userNome: string;
  userEmail: string;
  notificacoes: NotificacoesAdminPayload;
  temaPanel: TemaPanel;
};

function applyTemaPanelToDom(tema: TemaPanel) {
  document.documentElement.dataset.theme = tema;
  const adminRoot = document.querySelector<HTMLElement>(".admin-panel-root");
  if (adminRoot) adminRoot.dataset.theme = tema;
}

export function AdminTopHeader({
  userNome,
  notificacoes,
  temaPanel,
  abas,
}: AdminTopHeaderProps & { abas?: ReactNode }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimisticTema, setOptimisticTema] = useOptimistic(temaPanel);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [resultados, setResultados] = useState<ResultadoBusca[]>([]);
  const [buscando, setBuscando] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const [notifs, setNotifs] = useState(notificacoes);

  const recarregarNotificacoes = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/notificacoes", { cache: "no-store" });
      if (res.ok) setNotifs((await res.json()) as NotificacoesAdminPayload);
    } catch {
      // Mantém a lista atual; o próximo ciclo tenta de novo.
    }
  }, []);

  // O layout do Admin não re-renderiza entre páginas — polling mantém o sino vivo.
  useEffect(() => {
    const timer = setInterval(recarregarNotificacoes, INTERVALO_NOTIFICACOES_MS);
    return () => clearInterval(timer);
  }, [recarregarNotificacoes]);

  function abrirNotificacao(n: NotificacaoAdminDTO) {
    setNotifOpen(false);
    if (!n.lida) {
      setNotifs((prev) => ({
        itens: prev.itens.map((i) => (i.id === n.id ? { ...i, lida: true } : i)),
        naoLidas: Math.max(0, prev.naoLidas - 1),
      }));
      marcarNotificacaoAdminLida(n.id).catch(() => recarregarNotificacoes());
    }
    if (n.url) router.push(n.url);
  }

  async function marcarTodasLidas() {
    setNotifs((prev) => ({
      itens: prev.itens.map((i) => ({ ...i, lida: true })),
      naoLidas: 0,
    }));
    try {
      await marcarTodasNotificacoesAdminLidas();
    } catch {
      toast.error("Não foi possível marcar as notificações como lidas.");
      void recarregarNotificacoes();
    }
  }

  useEffect(() => {
    if (!notifOpen) return;
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [notifOpen]);

  useEffect(() => {
    if (!searchOpen) {
      setResultados([]);
      return;
    }
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setResultados([]);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchQuery || searchQuery.length < 2) {
      setResultados([]);
      return;
    }
    const timer = setTimeout(async () => {
      setBuscando(true);
      try {
        const res = await fetch(`/api/admin/busca?q=${encodeURIComponent(searchQuery)}`);
        const data = await res.json();
        setResultados(data.resultados ?? []);
      } catch {
        setResultados([]);
      } finally {
        setBuscando(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setResultados([]);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  function toggleTheme() {
    const nextTema = proximoTemaPanel(optimisticTema);
    startTransition(async () => {
      setOptimisticTema(nextTema);
      applyTemaPanelToDom(nextTema);
      const result = await alternarTemaPanelStaff(nextTema);
      if (!result.success) {
        applyTemaPanelToDom(temaPanel);
        toast.error(result.message || "Não foi possível salvar o tema.");
        router.refresh();
        return;
      }
      router.refresh();
    });
  }

  const ThemeIcon =
    optimisticTema === "claro"
      ? Sun
      : optimisticTema === "escuro"
        ? Moon
        : Gem;
  const themeLabel = TEMA_PANEL_LABELS[optimisticTema];

  const STATUS_COR: Record<string, string> = {
    TRIAL: "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
    ATIVO: "bg-emerald-500/10 text-emerald-600",
    VENCIDO: "bg-red-500/10 text-red-500",
    CANCELADO: "bg-gray-500/10 text-gray-500",
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface pl-16 pr-4 lg:px-6">
      {abas ? <div className="admin-topo-abas min-w-0 flex-1">{abas}</div> : null}
      <div ref={searchRef} className={cn("relative flex items-center gap-3", abas ? "admin-topo-busca" : undefined)}>
        {searchOpen ? (
          <div className="relative">
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar clientes, afiliados, planos..."
              className="w-80 rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
            />
            {(resultados.length > 0 || buscando) && (
              <div className="absolute left-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
                {buscando ? (
                  <p className="px-4 py-3 text-sm text-muted">Buscando...</p>
                ) : (
                  <div className="py-2">
                    {resultados.map((r) => (
                      <Link
                        key={`${r.tipo}-${r.id}`}
                        href={r.href}
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery("");
                          setResultados([]);
                        }}
                        className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-background"
                      >
                        <span className="shrink-0 text-lg">{r.icone}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {r.titulo}
                          </p>
                          <p className="truncate text-xs text-muted">{r.subtitulo}</p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            STATUS_COR[r.badge] ?? "bg-border text-muted",
                          )}
                        >
                          {r.badge}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
            {searchQuery.length >= 2 && !buscando && resultados.length === 0 && (
              <div className="absolute left-0 top-full z-50 mt-2 w-80 rounded-2xl border border-border bg-surface p-4 shadow-xl">
                <p className="text-center text-sm text-muted">
                  Nenhum resultado para &quot;{searchQuery}&quot;
                </p>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm text-muted transition hover:text-foreground"
          >
            <Search size={14} />
            <span>Buscar...</span>
            <kbd className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted">
              ⌘K
            </kbd>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          disabled={isPending}
          className="rounded-lg p-2 text-muted transition hover:bg-background hover:text-foreground disabled:opacity-60"
          aria-label={`Tema: ${themeLabel}. Clique para alternar.`}
          title={`Tema: ${themeLabel}`}
        >
          <ThemeIcon size={16} aria-hidden />
        </button>

        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              if (!notifOpen) void recarregarNotificacoes();
              setNotifOpen((o) => !o);
            }}
            aria-expanded={notifOpen}
            aria-label={
              notifs.naoLidas > 0
                ? `Notificações: ${notifs.naoLidas} não lidas`
                : "Notificações"
            }
            className="relative rounded-lg p-2 text-muted transition hover:bg-background hover:text-foreground"
          >
            <Bell size={16} aria-hidden />
            {notifs.naoLidas > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white">
                {notifs.naoLidas > 99 ? "99+" : notifs.naoLidas}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                <p className="text-sm font-semibold text-foreground">Notificações</p>
                <button
                  type="button"
                  onClick={marcarTodasLidas}
                  disabled={notifs.naoLidas === 0}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-accent)] transition hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline"
                >
                  <CheckCheck size={13} aria-hidden />
                  Marcar todas como lidas
                </button>
              </div>

              {notifs.itens.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted">
                  Nenhuma notificação
                </p>
              ) : (
                <ul className="max-h-[26rem] overflow-y-auto p-1.5">
                  {notifs.itens.map((n) => {
                    const ui = uiDaAtividade(n.tipo);
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => abrirNotificacao(n)}
                          className={cn(
                            "flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-background",
                            !n.lida &&
                              "bg-[color-mix(in_srgb,var(--color-accent)_7%,transparent)]",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                              ui.className,
                            )}
                          >
                            <ui.Icon size={15} aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={cn(
                                "line-clamp-2 text-sm text-foreground",
                                !n.lida && "font-semibold",
                              )}
                            >
                              {n.titulo}
                            </span>
                            {n.descricao ? (
                              <span className="mt-0.5 block truncate text-xs text-muted">
                                {n.descricao}
                              </span>
                            ) : null}
                            <span className="mt-0.5 block text-[11px] text-muted">
                              {tempoRelativo(n.criadaEm)}
                            </span>
                          </span>
                          {!n.lida ? (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--color-accent)]">
                              <span className="sr-only">Não lida</span>
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="border-t border-border px-4 py-2.5 text-right">
                <Link
                  href="/admin#atividade"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs font-semibold text-[var(--color-accent)] hover:underline"
                >
                  Ver todas →
                </Link>
              </div>
            </div>
          )}
        </div>

        <Link
          href="/admin/configuracoes?tab=minha-conta"
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-background"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-bold text-white">

            {userNome.charAt(0).toUpperCase()}
          </div>
          <span className="hidden text-sm font-medium text-foreground sm:block">
            {userNome.split(" ")[0]}
          </span>
        </Link>

        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted transition hover:bg-background hover:text-red-500"
        >
          <LogOut size={14} />
          <span className="hidden sm:block">Sair</span>
        </button>
      </div>
    </header>
  );
}
