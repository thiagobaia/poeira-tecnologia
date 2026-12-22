"use client";

import { StoreSheet } from "@/components/store/store-sheet";
import { useStoreInteractivity } from "@/components/store/store-interactivity";
import { formatarMoeda } from "@/lib/format";
import { ShoppingBag } from "lucide-react";
import Image from "next/image";

export function ProdutoDrawer() {
  const {
    produtos,
    produtoAtivoId,
    closeProduto,
    openAgendamento,
    setWhatsappMensagem,
    openWhatsApp,
    telefone,
  } = useStoreInteractivity();

  const produto = produtos.find((p) => p.id === produtoAtivoId);
  const open = Boolean(produtoAtivoId);

  if (!produto) {
    return (
      <StoreSheet open={open} onClose={closeProduto} title="Produto">
        <p className="text-[var(--store-text-muted,var(--muted))]">
          Produto não encontrado.
        </p>
      </StoreSheet>
    );
  }

  const msgCompra = `Olá! Gostaria de comprar: ${produto.nome} (${formatarMoeda(produto.precoAtual)}). Vi no site de vocês.`;

  return (
    <StoreSheet
      open={open}
      onClose={closeProduto}
      title={produto.nome}
      description={
        produto.categoriaNome
          ? `${produto.categoriaNome} · ${formatarMoeda(produto.precoAtual)}`
          : formatarMoeda(produto.precoAtual)
      }
    >
      <div className="space-y-5 pb-4">
        <div className="relative mx-auto aspect-square w-full max-w-[280px] overflow-hidden rounded-2xl bg-[var(--store-bg-alt,var(--surface))]">
          {produto.foto ? (
            <Image
              src={produto.foto}
              alt={produto.nome}
              fill
              sizes="280px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[var(--store-text-muted,var(--muted))]">
              Sem foto
            </div>
          )}
        </div>

        {produto.emPromocao ? (
          <p className="text-center text-[0.95rem]">
            <span className="mr-2 text-[var(--store-text-muted,var(--muted))] line-through">
              {formatarMoeda(produto.precoVenda)}
            </span>
            <span className="font-semibold text-[var(--store-accent,var(--accent))]">
              {formatarMoeda(produto.precoAtual)}
            </span>
          </p>
        ) : (
          <p className="text-center text-[1.15rem] font-semibold tabular-nums">
            {formatarMoeda(produto.precoAtual)}
          </p>
        )}

        <div className="flex flex-col gap-2">
          {telefone ? (
            <button
              type="button"
              onClick={() => {
                setWhatsappMensagem(msgCompra);
                openWhatsApp(msgCompra);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3.5 text-[1rem] font-semibold text-white"
            >
              <ShoppingBag className="h-4 w-4" />
              Comprar via WhatsApp
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              closeProduto();
              openAgendamento();
            }}
            className="rounded-xl border border-[var(--store-border,var(--border))] px-4 py-3 text-[0.95rem] font-medium"
          >
            Agendar e comprar no local
          </button>
        </div>
      </div>
    </StoreSheet>
  );
}
