"use client";

import { gruposNav, itemAtivo } from "@/components/layout/admin-nav";
import type { AvisosNav } from "@/components/layout/admin-sidebar";
import type { Recursos } from "@/lib/recursos";
import { cn } from "@/lib/cn";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** As páginas do grupo aberto, em pílulas no topo. */
export function AdminAbas({ recursos, avisos }: { recursos: Recursos; avisos: AvisosNav }) {
  const caminho = usePathname();
  const grupos = gruposNav(recursos);
  const grupo = grupos.find((g) => g.itens.some((i) => itemAtivo(caminho, i))) ?? grupos[0];
  return (
    <nav aria-label={grupo.titulo} className="-my-1 flex min-w-0 items-center gap-1.5 overflow-x-auto py-1 [scrollbar-width:none]">
      {grupo.itens.map((i) => {
        const ativo = itemAtivo(caminho, i);
        const qtd = i.aviso ? avisos[i.aviso] : 0;
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={ativo ? "page" : undefined}
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
              ativo ? "bg-foreground text-background" : "admin-pilula text-foreground/75 hover:text-foreground",
            )}
          >
            {i.rotulo}
            {qtd > 0 ? (
              <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold", ativo ? "bg-[var(--accent)] text-white" : "bg-red-500 text-white")}>
                {qtd}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
