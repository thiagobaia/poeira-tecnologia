"use client";

import { cn } from "@/lib/cn";
import { Building2, CalendarClock, FileText, Gift, Globe, LayoutGrid, Package, Receipt, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Aba = { href: string; rotulo: string; Icone: LucideIcon; exato?: boolean; tambem?: string[] };

const SECOES: Record<"financeiro" | "clientes", { rotulo: string; abas: Aba[] }> = {
  financeiro: {
    rotulo: "Telas do financeiro",
    abas: [
      { href: "/admin/financeiro", rotulo: "Resumo", Icone: LayoutGrid, exato: true },
      { href: "/admin/financeiro/transacoes", rotulo: "Transações", Icone: Receipt },
      { href: "/admin/financeiro/renovacoes", rotulo: "Renovações", Icone: CalendarClock },
      { href: "/admin/financeiro/notas", rotulo: "Notas fiscais", Icone: FileText },
      { href: "/admin/financeiro/cortesias", rotulo: "Cortesias", Icone: Gift },
      { href: "/admin/financeiro/saques", rotulo: "Saques", Icone: Wallet },
    ],
  },
  clientes: {
    rotulo: "Telas de clientes",
    abas: [
      { href: "/admin/contas", rotulo: "Clientes", Icone: Building2, tambem: ["/admin/clientes"] },
      { href: "/admin/dominios", rotulo: "Domínios", Icone: Globe },
      { href: "/admin/pacotes", rotulo: "Pacotes", Icone: Package },
    ],
  },
};

/** Barra com as telas de uma seção, igual no topo de cada uma delas. */
export function SecaoAbas({ secao }: { secao: keyof typeof SECOES }) {
  const caminho = usePathname();
  const { rotulo, abas } = SECOES[secao];
  return (
    <div className="pt-2">
      <nav aria-label={rotulo} className="admin-pilula mb-2 inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1">
        {abas.map((a) => {
          const ativo = a.exato
            ? caminho === a.href
            : [a.href, ...(a.tambem ?? [])].some((p) => caminho === p || caminho.startsWith(`${p}/`));
          return (
            <Link key={a.href} href={a.href} aria-current={ativo ? "page" : undefined}
              className={cn("inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors",
                ativo ? "bg-foreground text-background" : "text-muted hover:text-foreground")}>
              <a.Icone className="size-4" aria-hidden />
              {a.rotulo}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
