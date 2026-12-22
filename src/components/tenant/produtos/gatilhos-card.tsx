"use client";

import type { GatilhoFiltro, ProdutoItem } from "@/components/tenant/produtos/types";
import styles from "@/components/tenant/produtos/produtos.module.css";
import { cn } from "@/lib/cn";
import {
  Package,
  PackageOpen,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type GatilhosCardProps = {
  produtos: ProdutoItem[];
  onFiltroEstoqueCritico: () => void;
  onFiltroParado: () => void;
  onPromocaoProduto: (produto: ProdutoItem) => void;
};

type AlertaConfig = {
  key: string;
  tipo: "critico" | "atencao" | "info";
  icon: LucideIcon;
  titulo: string;
  descricao: string;
  acao?: string;
  onClick?: () => void;
};

const TIPO_STYLES = {
  critico: {
    icon: "text-[var(--produtos-danger)]",
  },
  atencao: {
    icon: "text-[var(--produtos-warning)]",
  },
  // Informativo (não é status): neutro, sem a cor do nicho.
  info: {
    icon: "text-[var(--muted-foreground)]",
  },
};

export function GatilhosCard({
  produtos,
  onFiltroEstoqueCritico: _onFiltroEstoqueCritico,
  onFiltroParado,
  onPromocaoProduto,
}: GatilhosCardProps) {
  const saindoRapido = produtos.filter((p) => p.giroEstoque > 0.5 && p.estoque > 0);
  const parados = produtos.filter((p) => p.diasSemVenda > 30 && p.estoque > 0);
  const estoqueAlto = produtos.filter(
    (p) => p.estoque > p.estoqueMinimo * 5 && p.giroEstoque < 0.1 && p.estoque > 0,
  );

  const alertas: AlertaConfig[] = [];

  for (const p of saindoRapido.slice(0, 3)) {
    alertas.push({
      key: `rapido-${p.id}`,
      tipo: "atencao",
      icon: TrendingUp,
      titulo: "Saindo rápido",
      descricao: `${p.nome} está saindo rápido — considere repor o estoque.`,
    });
  }

  if (parados.length > 0) {
    alertas.push({
      key: "parado",
      tipo: "info",
      icon: PackageOpen,
      titulo: "Produto parado",
      descricao: `${parados.length} ${parados.length === 1 ? "produto" : "produtos"} sem venda há mais de 30 dias.`,
      acao: "Criar promoção",
      onClick: () => {
        onFiltroParado();
        if (parados[0]) onPromocaoProduto(parados[0]);
      },
    });
  }

  for (const p of estoqueAlto.slice(0, 2)) {
    alertas.push({
      key: `alto-${p.id}`,
      tipo: "info",
      icon: Package,
      titulo: "Estoque alto",
      descricao: `${p.nome} tem estoque alto e baixo giro — avalie reposição.`,
    });
  }

  if (alertas.length === 0) return null;

  return (
    <div className={cn(styles.gatilhoScroll, "-mx-1 flex gap-4 overflow-x-auto px-1 pb-1")}>
      {alertas.map((a) => {
        const Icon = a.icon;
        const s = TIPO_STYLES[a.tipo];
        return (
          <div
            key={a.key}
            className={cn(styles.gatilhoCard, "cartao flex flex-1 flex-wrap items-center gap-4 p-5 sm:flex-nowrap")}
          >
            <div
              className={cn(
                "cartao-icone grid size-10 shrink-0 place-items-center rounded-full",
                s.icon,
              )}
            >
              <Icon className="size-[18px]" strokeWidth={1.6} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium">{a.titulo}</p>
              <p className="mt-0.5 text-sm text-[var(--muted-foreground)]">{a.descricao}</p>
            </div>
            {a.acao && a.onClick ? (
              <button
                type="button"
                onClick={a.onClick}
                className="btn-tinta shrink-0 max-sm:w-full max-sm:justify-center"
              >
                {a.acao}
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function matchesGatilhoFiltro(
  produto: ProdutoItem,
  filtro: GatilhoFiltro,
): boolean {
  if (!filtro) return true;
  if (filtro === "estoque_critico") {
    return produto.estoque <= produto.estoqueMinimo;
  }
  if (filtro === "parado") {
    return produto.diasSemVenda > 30 && produto.estoque > 0;
  }
  return true;
}
