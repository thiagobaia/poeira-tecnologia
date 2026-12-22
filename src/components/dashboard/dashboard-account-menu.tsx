"use client";

import { cn } from "@/lib/cn";
import { getUserInitials } from "@/lib/user-display";
import { ArrowLeftRight, ChevronDown, LogOut, Settings, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

type DashboardAccountMenuProps = {
  nome: string;
  email: string;
  fotoPerfil: string | null;
  onMinhaConta: () => void;
  onConfiguracoes: () => void;
  /** Outro painel da pessoa (ex.: negócio + afiliado). Link discreto, nada no topo. */
  outroPainel?: { href: string; label: string } | null;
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

export function DashboardAccountMenu({
  nome,
  email,
  fotoPerfil,
  onMinhaConta,
  onConfiguracoes,
  outroPainel = null,
}: DashboardAccountMenuProps) {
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
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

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
        <UserAvatar name={nome} imageUrl={fotoPerfil} size="sm" />
        <span className="hidden min-w-0 truncate text-sm font-medium text-foreground sm:inline">
          {nome}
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
              <UserAvatar name={nome} imageUrl={fotoPerfil} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {nome}
                </p>
                <p className="truncate text-xs text-muted">{email}</p>
              </div>
            </div>
          </div>

          <div className="p-1.5">
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-foreground/[0.04]"
              onClick={() => {
                setOpen(false);
                onMinhaConta();
              }}
            >
              <User className="h-4 w-4 text-muted" aria-hidden />
              Minha conta
            </button>
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-foreground/[0.04]"
              onClick={() => {
                setOpen(false);
                onConfiguracoes();
              }}
            >
              <Settings className="h-4 w-4 text-muted" aria-hidden />
              Configurações
            </button>

            {outroPainel ? (
              <Link
                href={outroPainel.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-muted transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden />
                {outroPainel.label}
              </Link>
            ) : null}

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
