"use client";

import { gruposNav, itemAtivo, type ItemNav } from "@/components/layout/admin-nav";
import type { Recursos } from "@/lib/recursos";
import { MARCA } from "@/marca";
import { cn } from "@/lib/cn";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export type AvisosNav = { whats: number; chamados: number; saques: number };

/**
 * Trilho de ícones (desktop) em grupos, com o nome no balão ao passar o mouse.
 * No celular vira gaveta com os nomes.
 */
export function AdminSidebar({ saquesPendentes, chamadosAbertos, recursos, whatsEsperando = 0 }: { saquesPendentes: number; chamadosAbertos: number; recursos: Recursos; whatsEsperando?: number }) {
  const caminho = usePathname();
  const [aberta, setAberta] = useState(false);
  const grupos = gruposNav(recursos);
  const avisos: AvisosNav = { whats: whatsEsperando, chamados: chamadosAbertos, saques: saquesPendentes };
  const n = (i: ItemNav) => (i.aviso ? avisos[i.aviso] : 0);

  return (
    <>
      {/* Desktop: trilho */}
      <aside className="admin-trilho hidden w-[76px] shrink-0 flex-col items-center gap-3 py-4 pl-3 lg:flex" aria-label="Admin">
        <Link href="/admin" className="mb-1 block" title={MARCA.empresa}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={MARCA.foto} alt={MARCA.empresa} className="size-11 rounded-2xl object-cover shadow-sm" />
        </Link>
        <nav className="flex flex-1 flex-col items-center gap-3">
          {grupos.map((g) => (
            <ul key={g.id} className="admin-trilho-grupo flex flex-col gap-1 rounded-full p-1.5" aria-label={g.titulo}>
              {g.itens.map((i) => {
                const ativo = itemAtivo(caminho, i);
                const qtd = n(i);
                return (
                  <li key={i.href} className="group relative">
                    <Link
                      href={i.href}
                      aria-label={i.rotulo}
                      aria-current={ativo ? "page" : undefined}
                      className={cn(
                        "grid size-10 place-items-center rounded-full transition-colors",
                        ativo ? "bg-[var(--accent)] text-white shadow-sm" : "text-muted hover:bg-foreground/[0.06] hover:text-foreground",
                      )}
                    >
                      <i.Icone size={18} strokeWidth={ativo ? 2.1 : 1.8} aria-hidden />
                    </Link>
                    {qtd > 0 ? (
                      <span className="pointer-events-none absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[var(--surface)]">
                        {qtd > 9 ? "9+" : qtd}
                      </span>
                    ) : null}
                    <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1 text-xs font-medium text-background opacity-0 transition-opacity group-hover:opacity-100">
                      {i.rotulo}
                    </span>
                  </li>
                );
              })}
            </ul>
          ))}
        </nav>
      </aside>

      {/* Celular: gaveta */}
      <button type="button" aria-label="Abrir menu" onClick={() => setAberta(true)}
        className="fixed left-3 top-3 z-40 grid size-10 place-items-center rounded-full border border-border bg-surface text-foreground lg:hidden">
        <Menu size={18} aria-hidden />
      </button>
      {aberta ? <div aria-hidden onClick={() => setAberta(false)} className="fixed inset-0 z-40 bg-black/40 lg:hidden" /> : null}
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-surface transition-transform duration-200 lg:hidden", aberta ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center gap-3 px-5 pb-3 pt-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={MARCA.foto} alt="" className="size-10 rounded-xl object-cover" />
          <span className="min-w-0 flex-1 font-display text-[15px] font-bold leading-tight text-foreground">{MARCA.empresa}</span>
          <button type="button" aria-label="Fechar menu" onClick={() => setAberta(false)} className="grid size-10 place-items-center rounded-full text-muted">
            <X size={18} aria-hidden />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          {grupos.map((g) => (
            <div key={g.id} className="mt-3">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{g.titulo}</p>
              {g.itens.map((i) => {
                const ativo = itemAtivo(caminho, i);
                const qtd = n(i);
                return (
                  <Link key={i.href} href={i.href} onClick={() => setAberta(false)} aria-current={ativo ? "page" : undefined}
                    className={cn("flex min-h-11 items-center gap-3 rounded-full px-3 text-[15px] font-medium", ativo ? "bg-[var(--accent)] text-white" : "text-foreground/80")}>
                    <i.Icone size={18} aria-hidden />
                    <span className="flex-1">{i.rotulo}</span>
                    {qtd > 0 ? <span className="grid min-w-5 place-items-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold leading-5 text-white">{qtd}</span> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
