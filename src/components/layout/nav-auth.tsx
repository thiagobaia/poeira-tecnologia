"use client";

import { cn } from "@/lib/cn";
import { CARGO_LABELS } from "@/lib/cargo-nav";
import {
  rotuloPainelProfissional,
  type NavAuthSnapshot,
} from "@/lib/visitante-publico";
import {
  LayoutDashboard,
  LogOut,
  CreditCard,
  Users,
  Shield,
  Wrench,
  Briefcase,
} from "lucide-react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

function IconChevronDown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className}>
      <path d="M6 9l6 6l6 -6" />
    </svg>
  );
}

export function NavAuth({
  onDarkHero,
  auth,
}: {
  onDarkHero: boolean;
  auth: NavAuthSnapshot;
}) {
  const [avatarOpen, setAvatarOpen] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!avatarOpen) return;
    function onClick(e: MouseEvent) {
      if (!avatarRef.current?.contains(e.target as Node)) {
        setAvatarOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAvatarOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [avatarOpen]);

  if (!auth.logado) {
    return (
      <div className="flex items-center gap-3">
        <Link
          href="/login"
          className={cn(
            "transition-colors hover:underline hover:underline-offset-4",
            onDarkHero ? "text-white/80 hover:text-white" : "text-muted hover:text-foreground",
          )}
        >
          Entrar
        </Link>
        <Link
          href="/cadastro"
          className="rounded-lg bg-[#1F5C3F] px-3 py-2 font-semibold text-white transition-colors hover:bg-[#1a55e0]"
        >
          Criar conta
        </Link>
      </div>
    );
  }

  const { perfil, nome, email, cargo, painelHref } = auth;

  const itens: {
    href: string;
    label: string;
    Icon: typeof LayoutDashboard;
  }[] = [];

  if (perfil === "admin") {
    itens.push({ href: "/admin", label: "Admin", Icon: Shield });
  } else if (perfil === "afiliado") {
    itens.push({
      href: "/afiliados/painel",
      label: "Painel",
      Icon: LayoutDashboard,
    });
    itens.push({ href: "/afiliados", label: "Afiliados", Icon: Users });
  } else if (perfil === "profissional") {
    itens.push({
      href: painelHref,
      label: rotuloPainelProfissional(cargo),
      Icon: LayoutDashboard,
    });
  } else {
    itens.push({
      href: "/dashboard",
      label: "Painel",
      Icon: LayoutDashboard,
    });
    itens.push({
      href: "/conta/ferramentas",
      label: "Minhas ferramentas",
      Icon: Wrench,
    });
    itens.push({
      href: "/conta/servicos",
      label: "Meus serviços",
      Icon: Briefcase,
    });
    itens.push({
      href: "/planos",
      label: "Meu plano",
      Icon: CreditCard,
    });
  }

  return (
    <div className="relative" ref={avatarRef}>
      <button
        type="button"
        onClick={() => setAvatarOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 transition hover:bg-background/50"
        aria-expanded={avatarOpen}
        aria-haspopup="menu"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1F5C3F] text-xs font-bold text-white">
          {nome.charAt(0).toUpperCase() || "?"}
        </div>
        <span className={cn("hidden text-sm font-medium sm:block", onDarkHero ? "text-white" : "text-foreground")}>
          {nome.split(" ")[0]}
        </span>
        <IconChevronDown className="h-3 w-3 text-muted" />
      </button>

      {avatarOpen ? (
        <div
          className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-[var(--site-header-bg)] shadow-xl"
          role="menu"
        >
          <div className="border-b border-border px-4 py-3">
            <p className="truncate text-[15px] font-semibold text-foreground">{nome}</p>
            <p className="truncate text-xs text-muted">{email}</p>
            {perfil === "profissional" && cargo ? (
              <p className="mt-1 text-xs font-medium text-[#1F5C3F]">
                {CARGO_LABELS[cargo]}
              </p>
            ) : null}
          </div>
          <div className="space-y-0.5 p-1.5">
            {itens.map((item) => (
              <Link
                key={item.href + item.label}
                href={item.href}
                onClick={() => setAvatarOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-[15px] text-foreground transition hover:bg-background"
                role="menuitem"
              >
                <item.Icon className="h-4 w-4 text-[#1F5C3F]" aria-hidden />
                {item.label}
              </Link>
            ))}
            <div className="my-1 h-px bg-border" />
            <button
              type="button"
              onClick={() => {
                setAvatarOpen(false);
                void signOut({ callbackUrl: "/" });
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[15px] text-red-500 transition hover:bg-red-500/5"
              role="menuitem"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sair
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
