"use client";

import { cn } from "@/lib/cn";
import { NavGrupoColapsavel } from "@/components/layout/nav-grupo-colapsavel";
import type { SiteBrandLogos } from "@/lib/site-config";
import {
  Boxes,
  Building2,
  CreditCard,
  Globe,
  GraduationCap,
  House,
  LifeBuoy,
  Lock,
  Menu,
  ReceiptText,
  Settings,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type DashboardAbaNavItem = {
  id: string;
  label: string;
  icone: string;
  /** Cadeado — valor estável do server; UI só após mount na sidebar. */
  bloqueada: boolean;
};

export type DashboardNavLinkItem = {
  kind: "link";
  href: string;
  label: string;
  icone?: string;
  /** Âncora do passo a passo do painel. */
  tour?: string;
};

export type DashboardNavTabItem = {
  kind: "tab";
  id: string;
  label: string;
  icone: string;
  bloqueada: boolean;
};

export type DashboardNavGroupItem = {
  kind: "group";
  id: string;
  label: string;
  icone: string;
  items: Array<DashboardNavTabItem | DashboardNavLinkItem>;
};

export type DashboardNavEntry =
  | DashboardNavTabItem
  | DashboardNavLinkItem
  | DashboardNavGroupItem;

type DashboardSidebarProps = {
  logos: SiteBrandLogos;
  entries: DashboardNavEntry[];
  abaAtiva: string;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  onSelectAba: (id: string) => void;
};

/** Ícone de linha de cada item (as listas do menu ainda guardam emoji). */
const ICONES: Record<string, LucideIcon> = {
  "⚡": House,
  "🎓": GraduationCap,
  "🌐": Globe,
  "📋": ReceiptText,
  "📦": Boxes,
  "💳": CreditCard,
  "💬": LifeBuoy,
  "🏢": Building2,
  "⚙️": Settings,
};

function IconeMenu({ icone }: { icone: string }) {
  const Icone = ICONES[icone];
  return Icone ? <Icone className="size-[18px]" strokeWidth={1.6} /> : <>{icone}</>;
}

function itemAtivoNoGrupo(
  items: Array<DashboardNavTabItem | DashboardNavLinkItem>,
  abaAtiva: string,
  pathname: string,
) {
  return items.some((item) =>
    item.kind === "tab"
      ? item.id === abaAtiva
      : pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}

export function DashboardSidebar({
  logos,
  entries,
  abaAtiva,
  mobileOpen,
  onMobileOpenChange,
  onSelectAba,
}: DashboardSidebarProps) {
  const asideRef = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);
  const drawerHidden = mounted && !isDesktop && !mobileOpen;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const media = window.matchMedia("(min-width: 1024px)");
    function sync() {
      setIsDesktop(media.matches);
    }
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [mounted]);

  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onMobileOpenChange(false);
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, onMobileOpenChange]);

  useEffect(() => {
    if (!mobileOpen) return;
    const firstFocusable = asideRef.current?.querySelector<HTMLElement>(
      "button, a, [href], [tabindex]:not([tabindex='-1'])",
    );
    firstFocusable?.focus();
  }, [mobileOpen]);

  function handleSelect(id: string) {
    onSelectAba(id);
    onMobileOpenChange(false);
  }

  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C3F]/45 focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

  function renderTab(item: DashboardNavTabItem) {
    const isActive = abaAtiva === item.id;
    return (
      <button
        key={item.id}
        type="button"
        data-tour={`nav-${item.id}`}
        onClick={() => handleSelect(item.id)}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-left text-[15px] font-medium transition-colors",
          focusRing,
          isActive
            ? "conta-item-ativo"
            : "text-muted hover:bg-foreground/[0.04] hover:text-foreground",
        )}
      >
        <span className="shrink-0 text-base leading-none" aria-hidden>
          <IconeMenu icone={item.icone} />
        </span>
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {mounted && item.bloqueada ? (
          <span className="shrink-0 text-xs opacity-70" aria-hidden>
            <Lock className="size-3.5" strokeWidth={2} aria-hidden />
          </span>
        ) : null}
      </button>
    );
  }

  function renderLink(item: DashboardNavLinkItem, nested = false) {
    const isActive =
      pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        data-tour={item.tour}
        onClick={() => onMobileOpenChange(false)}
        className={cn(
          "flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-[15px] font-medium transition-colors",
          nested && "py-2",
          focusRing,
          isActive
            ? nested
              ? "conta-item-ativo"
              : "conta-item-ativo"
            : nested
              ? "text-muted hover:bg-foreground/[0.04] hover:text-foreground"
              : "text-muted hover:bg-foreground/[0.04] hover:text-foreground",
        )}
      >
        {item.icone ? (
          <span className="shrink-0 text-base leading-none" aria-hidden>
            <IconeMenu icone={item.icone} />
          </span>
        ) : null}
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
      </Link>
    );
  }

  return (
    <>
      {mobileOpen ? (
        <div
          className="fixed inset-x-0 bottom-0 top-14 z-40 bg-foreground/25 backdrop-blur-[2px] lg:hidden"
          onClick={() => onMobileOpenChange(false)}
          aria-hidden
        />
      ) : null}

      <aside
        ref={asideRef}
        id="dashboard-sidebar-nav"
        aria-hidden={drawerHidden || undefined}
        inert={drawerHidden || undefined}
        className={cn(
          "dashboard-sidebar z-50 flex w-[240px] shrink-0 flex-col border border-border bg-surface text-foreground",
          "max-lg:fixed max-lg:bottom-0 max-lg:left-0 max-lg:top-14 max-lg:h-auto max-lg:shadow-xl max-lg:transition-transform max-lg:duration-200",
          mobileOpen ? "max-lg:translate-x-0" : "max-lg:-translate-x-full",
          "lg:sticky lg:top-3 lg:my-3 lg:ml-3 lg:h-[calc(100svh-1.5rem)] lg:translate-x-0",
        )}
        aria-label="Navegação do painel"
      >
        <div className="flex items-center gap-2 px-6 pb-2 pt-6">
          <div className="min-w-0">
            {logos.logoTextoPreto ? (
              <>
                <img
                  src={logos.logoTextoPreto}
                  className="h-6 w-auto max-w-[148px] object-contain object-left [html[data-site-theme=dark]_&]:hidden"
                  alt="Poeira Tecnologia"
                />
                <img
                  src={logos.logoTextoBranco ?? logos.logoTextoPreto}
                  className="hidden h-6 w-auto max-w-[148px] object-contain object-left [html[data-site-theme=dark]_&]:block"
                  alt="Poeira Tecnologia"
                />
              </>
            ) : (
              <span className="font-display text-lg font-bold tracking-tight text-foreground">
                Poeira Tecnologia
              </span>
            )}
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain px-2.5 py-4">
          {entries.map((entry) => {
            if (entry.kind === "tab") return renderTab(entry);
            if (entry.kind === "link") return renderLink(entry);
            return (
              <NavGrupoColapsavel
                key={entry.id}
                label={entry.label}
                icone={entry.icone}
                grupoAtivo={itemAtivoNoGrupo(entry.items, abaAtiva, pathname)}
                variant="dashboard"
              >
                {entry.items.map((child) =>
                  child.kind === "tab"
                    ? renderTab(child)
                    : renderLink(child, true),
                )}
              </NavGrupoColapsavel>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

type DashboardMobileMenuButtonProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function DashboardMobileMenuButton({
  open,
  onOpenChange,
}: DashboardMobileMenuButtonProps) {
  return (
    <button
      type="button"
      data-tour="menu-conta"
      className="rounded-lg p-2 text-muted transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C3F]/50 lg:hidden"
      onClick={() => onOpenChange(!open)}
      aria-expanded={open}
      aria-controls="dashboard-sidebar-nav"
      aria-label={open ? "Fechar menu" : "Abrir menu"}
    >
      {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
    </button>
  );
}
