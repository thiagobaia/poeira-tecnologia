"use client";

import { cn } from "@/lib/cn";
import {
  CARGO_LABELS,
  getNavPorCargo,
  type CargoNavItem,
} from "@/lib/cargo-nav";
import type { CargoPlataforma } from "@/generated/prisma/client";
import Link from "next/link";
import { usePathname } from "next/navigation";

type StaffSidebarProps = {
  cargo: CargoPlataforma;
  /** Badge opcional no primeiro item (ex.: fila aberta no Suporte). */
  badgePrimeiroItem?: number;
};

/**
 * Sidebar vertical dos painéis staff. Identidade + nav — nada de menu do
 * usuário aqui (foi movido para o header do topo direito, padrão cliente).
 */
export function StaffSidebar({
  cargo,
  badgePrimeiroItem = 0,
}: StaffSidebarProps) {
  const pathname = usePathname();
  const navItems: CargoNavItem[] = getNavPorCargo(cargo);
  const painelLabel = CARGO_LABELS[cargo];

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-white/8 bg-[#0d0d0d] md:flex">
      <div className="border-b border-white/8 px-6 py-6">
        <p className="font-display text-lg font-bold text-white">Poeira Tecnologia</p>
        <p className="mt-0.5 text-xs uppercase tracking-widest text-white/30">
          {painelLabel}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item, index) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-[#1F5C3F] text-white"
                  : "text-white/60 hover:bg-white/5 hover:text-white",
              )}
            >
              <span aria-hidden>{item.icone}</span>
              <span className="flex-1">{item.label}</span>
              {index === 0 && badgePrimeiroItem > 0 ? (
                <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {badgePrimeiroItem}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
