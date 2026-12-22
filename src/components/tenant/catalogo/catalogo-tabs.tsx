"use client";

import { resolveTenantHref } from "@/lib/tenant-href";
import { Package, ShoppingBag, Images } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export type CatalogoTab = "servicos" | "pacotes" | "produtos" | "portfolio";

type TabDef = {
  id: CatalogoTab;
  label: string;
  icon: ReactNode;
};

type CatalogoTabsProps = {
  basePath: string;
  tabAtiva: CatalogoTab;
  /** Ocultar aba de produtos (ex.: dog walker). */
  mostrarProdutos?: boolean;
  /** Label dinâmico da aba serviços (por segmento). */
  servicosLabel?: string;
  /** Aba Portfolio — somente nicho estética. */
  mostrarPortfolio?: boolean;
};

export function CatalogoTabs({
  basePath,
  tabAtiva,
  mostrarProdutos = true,
  mostrarPortfolio = false,
  servicosLabel = "Serviços",
}: CatalogoTabsProps) {
  const tabs: TabDef[] = [
    { id: "servicos", label: servicosLabel, icon: <Package className="h-4 w-4" /> },
    ...(mostrarProdutos
      ? [
          {
            id: "produtos" as CatalogoTab,
            label: "Produtos",
            icon: <ShoppingBag className="h-4 w-4" />,
          },
        ]
      : []),
    ...(mostrarPortfolio
      ? [
          {
            id: "portfolio" as CatalogoTab,
            label: "Portfólio",
            icon: <Images className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  return (
    <nav role="tablist" aria-label="Abas de serviços" className="painel-abas">
      {tabs.map((tab) => {
        const ativa = tabAtiva === tab.id;
        const href = resolveTenantHref(basePath, `/catalogo?tab=${tab.id}`);
        return (
          <Link
            key={tab.id}
            href={href}
            role="tab"
            aria-selected={ativa}
            className="painel-aba"
          >
            {tab.icon}
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
