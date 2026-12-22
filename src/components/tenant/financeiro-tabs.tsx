"use client";

import { resolveTenantHref } from "@/lib/tenant-href";
import Link from "next/link";

export type FinanceiroTab = "resumo" | "movimentacoes" | "relatorios";

const TABS: Array<{ id: FinanceiroTab; label: string }> = [
  { id: "resumo", label: "Resumo" },
  { id: "movimentacoes", label: "Movimentações" },
  { id: "relatorios", label: "Relatórios" },
];

type Props = {
  basePath: string;
  tabAtiva: FinanceiroTab;
};

export function FinanceiroTabs({ basePath, tabAtiva }: Props) {
  return (
    <nav
      role="tablist"
      aria-label="Abas do financeiro"
      className="painel-abas"
    >
      {TABS.map((tab) => {
        const ativa = tab.id === tabAtiva;
        const href = resolveTenantHref(basePath, `/financeiro?tab=${tab.id}`);
        return (
          <Link
            key={tab.id}
            href={href}
            role="tab"
            aria-selected={ativa}
            className="painel-aba"
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
