"use client";

import type { ProdutoItem } from "@/components/tenant/produtos/types";
import { formatarMoeda } from "@/lib/format";
import { cn } from "@/lib/cn";
import { RowMenu } from "@/components/ui/row-menu";
import {
  Package,
  ShoppingCart,
  } from "lucide-react";

type ProdutoCardProps = {
  produto: ProdutoItem;
  onEditar: () => void;
  onVender: () => void;
  onMovimentacoes: () => void;
  onAjustarEstoque: () => void;
  onAlternarAtivo: () => void;
  onExcluir: () => void;
};

function calcMargem(precoVenda: number, precoCusto: number | null): number | null {
  if (precoCusto == null || precoVenda <= 0) return null;
  return Math.round(((precoVenda - precoCusto) / precoVenda) * 100);
}

function estoqueStatus(atual: number, minimo: number) {
  if (atual <= minimo) return "critico" as const;
  if (atual <= minimo * 2) return "atencao" as const;
  return "ok" as const;
}

export function ProdutoCard({
  produto: p,
  onEditar,
  onVender,
  onMovimentacoes,
  onAjustarEstoque,
  onAlternarAtivo,
  onExcluir,
}: ProdutoCardProps) {
  const margem = calcMargem(p.precoVenda, p.precoCusto);
  const status = estoqueStatus(p.estoque, p.estoqueMinimo);

  const selo = !p.ativo ? "Inativo" : p.emPromocao ? "Promoção" : p.destaque ? "Mais vendido" : null;
  const cheio = Math.min(1, p.estoque / Math.max(1, p.estoqueMinimo * 3));

  return (
    <li className={cn("cartao relative flex min-w-0 flex-col p-2", !p.ativo && "opacity-60")}>
      <button type="button" onClick={onEditar} aria-label={`Editar ${p.nome}`} className="block overflow-hidden rounded-[22px] bg-[var(--trilho)]">
        {p.foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.foto} alt="" className="aspect-[4/3] w-full object-cover" />
        ) : (
          <span className="grid aspect-[4/3] w-full place-items-center text-aco">
            <Package className="size-9" strokeWidth={1.4} aria-hidden />
          </span>
        )}
      </button>
      {selo ? <span className="absolute left-4 top-4 rounded-full bg-surface px-3 py-1.5 text-sm font-medium">{selo}</span> : null}
      <span className="absolute right-4 top-4 rounded-full bg-surface">
        <RowMenu
          label={`Ações de ${p.nome}`}
          itens={[
            { label: "Editar", onSelect: onEditar },
            { label: "Ajustar estoque", onSelect: onAjustarEstoque },
            { label: "Ver movimentações", onSelect: onMovimentacoes },
            { label: p.ativo ? "Desativar" : "Ativar", onSelect: onAlternarAtivo },
            { label: "Excluir", destrutivo: true, onSelect: onExcluir },
          ]}
        />
      </span>
      <div className="flex flex-1 flex-col px-2 pb-2 pt-4 text-center">
        <p className="text-balance text-[17px] font-medium leading-snug tracking-[-0.015em]">{p.nome}</p>
        <div className="mt-auto pt-2">
          <p className="text-[22px] tracking-[-0.04em] tabular-nums sm:text-[26px]">{formatarMoeda(p.precoAtual)}</p>
          <p className="text-sm text-aco">
            {p.emPromocao ? <s className="mr-1.5">{formatarMoeda(p.precoVenda)}</s> : null}
            {margem != null ? `${margem}% de margem` : p.categoria?.nome}
          </p>
          <span className="mx-2 mt-4 block h-2 overflow-hidden rounded-full bg-[var(--trilho)]" aria-hidden>
            <span className={cn("block h-full rounded-full", status === "critico" ? "bg-[var(--pop)]" : "bg-[var(--accent)]")} style={{ width: `${Math.max(p.estoque > 0 ? 4 : 0, cheio * 100)}%` }} />
          </span>
          <p className={cn("mt-2 text-sm", status === "critico" ? "font-medium" : "text-aco")}>
            {p.estoque === 0 ? "Acabou" : `${p.estoque} em estoque`}
            {status === "critico" && p.estoque > 0 ? `, mínimo ${p.estoqueMinimo}` : ""}
          </p>
          <button type="button" onClick={onVender} disabled={!p.ativo} className="btn-suave mt-4 flex w-full items-center justify-center gap-2">
            <ShoppingCart className="size-4" aria-hidden />
            Vender
          </button>
        </div>
      </div>
    </li>
  );
}
