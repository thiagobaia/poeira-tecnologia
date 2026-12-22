"use client";

import { RowMenu } from "@/components/ui/row-menu";

import {
  alternarDestaquePortfolio,
  alternarPublicoPortfolio,
  excluirItemPortfolio,
} from "@/actions/tenant/portfolio";
import { Janela } from "@/components/ui/janela";
import { Switch } from "@/components/ui/switch";
import { formatarData } from "@/lib/format";
import type { PortfolioItemListagem } from "@/lib/portfolio";
import { Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type PortfolioItemCardProps = {
  tenantSlug: string;
  item: PortfolioItemListagem;
  mostrarCliente?: boolean;
  mostrarSetas?: boolean;
  pending?: boolean;
  onEdit: (item: PortfolioItemListagem) => void;
  onChanged: () => void;
  onMove?: (direcao: "up" | "down") => void;
};

export function PortfolioItemCard({
  tenantSlug,
  item,
  mostrarCliente = false,
  mostrarSetas = false,
  pending = false,
  onEdit,
  onChanged,
  onMove,
}: PortfolioItemCardProps) {
  const [hover, setHover] = useState(false);
  const [busy, setBusy] = useState(false);
  const [remover, setRemover] = useState(false);
  const fotoHover = hover && item.fotoAntes ? item.fotoAntes : item.fotoDepois;

  async function withBusy(fn: () => Promise<{ success: boolean; message: string }>) {
    setBusy(true);
    const result = await fn();
    setBusy(false);
    if (result.success) {
      toast.success(result.message);
      onChanged();
    } else {
      toast.error(result.message);
    }
  }

  const titulo = item.titulo || item.servicoNome || "Sem título";
  return (
    <article className="cartao group relative flex min-w-0 flex-col p-2">
      <button
        type="button"
        aria-label={`Editar ${titulo}`}
        className="relative block overflow-hidden rounded-[22px] bg-[var(--trilho)]"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={() => onEdit(item)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fotoHover} alt="" className="aspect-[4/5] w-full object-cover" />
        {item.fotoAntes ? (
          <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-sm font-medium text-white">
            {hover ? "Antes" : "Depois"}
          </span>
        ) : null}
      </button>
      <span className="absolute right-4 top-4 rounded-full bg-surface">
        <RowMenu
          label={`Ações de ${titulo}`}
          itens={[
            { label: "Editar", onSelect: () => onEdit(item) },
            {
              label: item.destaque ? "Tirar do destaque" : "Pôr em destaque",
              disabled: busy || pending || !item.publicoOnePage,
              onSelect: () => void withBusy(() => alternarDestaquePortfolio(tenantSlug, item.id, !item.destaque)),
            },
            ...(mostrarSetas && onMove
              ? [
                  { label: "Mover pra frente", disabled: pending, onSelect: () => onMove("up") },
                  { label: "Mover pra trás", disabled: pending, onSelect: () => onMove("down") },
                ]
              : []),
            { label: "Remover", destrutivo: true, disabled: busy, onSelect: () => setRemover(true) },
          ]}
        />
      </span>
      {item.destaque ? (
        <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--pop)] px-3 py-1 text-sm font-medium text-[#1d1d1f]">
          <Star className="size-3.5 fill-current" strokeWidth={0} aria-hidden />
          <span className="max-sm:sr-only">Destaque</span>
        </span>
      ) : null}

      <div className="flex flex-1 flex-col items-center px-2 pb-3 pt-4 text-center">
        <p className="text-balance text-[17px] font-medium leading-snug tracking-[-0.015em]">{titulo}</p>
        <p className="cartao-apoio mt-0.5 max-w-full truncate text-[15px]">
          {mostrarCliente && item.clienteNome ? item.clienteNome : item.profissionalNome}
        </p>
        <p className="cartao-apoio text-sm tabular-nums">{formatarData(item.criadoEm)}</p>
        <label className="mt-auto flex min-h-11 cursor-pointer items-center gap-2.5 pt-2 text-sm text-aco">
          <Switch
            checked={item.publicoOnePage}
            disabled={busy || pending}
            aria-label={`${titulo} aparece no site`}
            onCheckedChange={(publico) => void withBusy(() => alternarPublicoPortfolio(tenantSlug, item.id, publico))}
          />
          {item.publicoOnePage ? "No site" : "Só aqui"}
        </label>
      </div>
      {remover ? (
        <Janela titulo="Remover do portfólio?" onClose={() => setRemover(false)}>
          <p className="text-[15px] text-aco">{titulo} sai daqui e do seu site.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn-suave" onClick={() => setRemover(false)}>Cancelar</button>
            <button
              type="button"
              className="btn-tinta"
              disabled={busy}
              onClick={() => {
                setRemover(false);
                void withBusy(() => excluirItemPortfolio(tenantSlug, item.id));
              }}
            >
              Remover
            </button>
          </div>
        </Janela>
      ) : null}
    </article>
  );
}
