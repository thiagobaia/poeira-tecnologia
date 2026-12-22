"use client";

import { alternarTemaPanelStaff } from "@/actions/staff-preferencias";
import { cn } from "@/lib/cn";
import {
  proximoTemaPanel,
  TEMA_PANEL_LABELS,
  type TemaPanel,
} from "@/lib/panel-theme";
import { getUserInitials } from "@/lib/user-display";
import { Bell, ChevronDown, Gem, LogOut, Moon, Settings, Sun, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";

/**
 * Header do topo direito dos painéis staff (Comercial, Financeiro, etc.).
 * Padrão idêntico ao painel do cliente (`DashboardAccountMenu`):
 * theme toggle · sino de notificações (placeholder) · avatar + nome + chevron → menu.
 */

type StaffTopHeaderProps = {
  userNome: string;
  userEmail: string;
  fotoPerfil: string | null;
  /** Rota do "Meu perfil" e "Configurações" no painel do cargo. */
  perfilHref: string;
  /** Tema atual do painel — controla o toggle rápido no header. */
  temaPanel: TemaPanel;
  notificacoes?: {
    id: string;
    titulo: string;
    mensagem: string;
    lida: boolean;
    criadoEm: Date | string;
  }[];
  naoLidas?: number;
};

function UserAvatar({
  name,
  imageUrl,
  size,
}: {
  name: string;
  imageUrl?: string | null;
  size: "sm" | "md";
}) {
  const dimension = size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-sm";

  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={imageUrl}
        src={imageUrl}
        alt=""
        className={cn(dimension, "shrink-0 rounded-full object-cover")}
      />
    );
  }

  return (
    <span
      className={cn(
        dimension,
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[#1F5C3F]/15 font-semibold text-[#1F5C3F]",
      )}
      aria-hidden
    >
      {getUserInitials(name)}
    </span>
  );
}

function applyTemaPanelToDom(tema: TemaPanel) {
  document.documentElement.dataset.theme = tema;
  const staffRoot = document.querySelector<HTMLElement>(".staff-panel-root");
  if (staffRoot) staffRoot.dataset.theme = tema;
}

function PanelThemeToggle({ temaPanel }: { temaPanel: TemaPanel }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimisticTema, setOptimisticTema] = useOptimistic(temaPanel);

  const Icon =
    optimisticTema === "claro"
      ? Sun
      : optimisticTema === "escuro"
        ? Moon
        : Gem;
  const label = TEMA_PANEL_LABELS[optimisticTema];

  function handleClick() {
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

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      className="rounded-lg p-2 text-muted transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C3F]/50 disabled:opacity-60"
      aria-label={`Tema: ${label}. Clique para alternar.`}
      title={`Tema: ${label}`}
    >
      <Icon size={18} aria-hidden />
    </button>
  );
}

function NotificacoesBell({
  notificacoes,
  naoLidas,
}: {
  notificacoes: StaffTopHeaderProps["notificacoes"];
  naoLidas: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function abrir() {
    setOpen((v) => !v);
    if (!open && naoLidas > 0) {
      startTransition(async () => {
        const { marcarNotificacoesLidasAction } = await import(
          "@/actions/staff-notificacoes"
        );
        await marcarNotificacoesLidasAction();
      });
    }
  }

  const itens = notificacoes ?? [];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={abrir}
        className="relative rounded-lg p-2 text-muted transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C3F]/50"
        aria-label="Notificações"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Bell size={18} aria-hidden />
        {naoLidas > 0 ? (
          <span className="absolute right-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {naoLidas > 9 ? "9+" : naoLidas}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-[70] mt-2 w-[min(calc(100vw-2rem),20rem)] overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
        >
          <div className="border-b border-border px-3 py-3">
            <p className="text-sm font-semibold text-foreground">
              Notificações
            </p>
          </div>
          {itens.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm text-muted">Nenhuma notificação.</p>
              <p className="mt-1 text-xs text-muted/80">
                Avisos de campanhas aprovadas, revisões e chamados aparecem
                aqui.
              </p>
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {itens.map((n) => (
                <li
                  key={n.id}
                  className={cn(
                    "border-b border-border/60 px-4 py-3 last:border-b-0",
                    !n.lida && "bg-[color-mix(in_srgb,var(--accent)_5%,transparent)]",
                  )}
                >
                  <p className="text-sm font-medium text-foreground">
                    {n.titulo}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{n.mensagem}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function AccountMenu({
  userNome,
  userEmail,
  fotoPerfil,
  perfilHref,
}: {
  userNome: string;
  userEmail: string;
  fotoPerfil: string | null;
  perfilHref: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const primeiroNome = userNome.split(" ")[0] || userNome;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex max-w-[min(100vw-8rem,16rem)] items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C3F]/50"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
      >
        <UserAvatar name={userNome} imageUrl={fotoPerfil} size="sm" />
        <span className="hidden min-w-0 truncate text-sm font-medium text-foreground sm:inline">
          {primeiroNome}
        </span>
        <ChevronDown
          className={cn(
            "hidden h-3.5 w-3.5 shrink-0 text-muted transition-transform sm:block",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-[70] mt-2 w-[min(calc(100vw-2rem),16rem)] overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
        >
          <div className="border-b border-border px-3 py-3">
            <div className="flex items-center gap-3">
              <UserAvatar name={userNome} imageUrl={fotoPerfil} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {userNome}
                </p>
                <p className="truncate text-xs text-muted">{userEmail}</p>
              </div>
            </div>
          </div>

          <div className="p-1.5">
            <Link
              href={perfilHref}
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-foreground/[0.04]"
              onClick={() => setOpen(false)}
            >
              <User className="h-4 w-4 text-muted" aria-hidden />
              Meu perfil
            </Link>
            <Link
              href={perfilHref}
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-foreground/[0.04]"
              onClick={() => setOpen(false)}
            >
              <Settings className="h-4 w-4 text-muted" aria-hidden />
              Configurações
            </Link>

            <div className="my-1 h-px bg-border" />

            <a
              href="/api/auth/signout"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-red-500 transition-colors hover:bg-red-500/5"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sair
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function StaffTopHeader({
  userNome,
  userEmail,
  fotoPerfil,
  perfilHref,
  temaPanel,
  notificacoes = [],
  naoLidas = 0,
}: StaffTopHeaderProps) {
  return (
    <header className="sticky top-0 z-[55] flex h-14 shrink-0 items-center justify-end gap-1 border-b border-border/60 bg-background/85 px-4 backdrop-blur-sm sm:px-6">
      <PanelThemeToggle temaPanel={temaPanel} />
      <NotificacoesBell notificacoes={notificacoes} naoLidas={naoLidas} />
      <AccountMenu
        userNome={userNome}
        userEmail={userEmail}
        fotoPerfil={fotoPerfil}
        perfilHref={perfilHref}
      />
    </header>
  );
}
