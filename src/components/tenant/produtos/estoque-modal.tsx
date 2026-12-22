"use client";

import type { ProdutoItem } from "@/components/tenant/produtos/types";
import { Janela } from "@/components/ui/janela";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { produtosApiUrl } from "@/lib/produtos-api";
import { useState } from "react";
import { toast } from "sonner";

type EstoqueModalProps = {
  tenantSlug: string;
  produto: ProdutoItem;
  onClose: () => void;
  onSaved: () => void;
};

export function EstoqueModal({
  tenantSlug,
  produto,
  onClose,
  onSaved,
}: EstoqueModalProps) {
  const [tipo, setTipo] = useState<"ENTRADA" | "AJUSTE">("ENTRADA");
  const [quantidade, setQuantidade] = useState(
    tipo === "AJUSTE" ? String(produto.estoque) : "1",
  );
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!motivo.trim()) {
      toast.error("Informe o motivo.");
      return;
    }
    setSalvando(true);
    try {
      const res = await fetch(produtosApiUrl(tenantSlug, "/estoque"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produtoId: produto.id,
          tipo,
          quantidade: Number(quantidade),
          motivo: motivo.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro na movimentação.");
      toast.success("Estoque atualizado.");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro na movimentação.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Janela titulo={produto.nome} onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid gap-5">
        <div role="group" aria-label="O que aconteceu" className="grid grid-cols-2 gap-2">
          {(
            [
              ["ENTRADA", "Chegou mais"],
              ["AJUSTE", "Corrigir a contagem"],
            ] as const
          ).map(([t, nome]) => (
            <button
              key={t}
              type="button"
              aria-pressed={tipo === t}
              onClick={() => {
                setTipo(t);
                setQuantidade(t === "AJUSTE" ? String(produto.estoque) : "1");
              }}
              className="escolha justify-center"
            >
              {nome}
            </button>
          ))}
        </div>
        <label className="block rounded-[22px] bg-[var(--trilho)] p-6 text-center">
          <span className="block text-sm text-aco">{tipo === "AJUSTE" ? "Tem quantos agora?" : "Quantos chegaram?"}</span>
          <input id="quantidade" type="number" min="0" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} className="busca-lisa numero-grande sem-setas min-w-0 bg-transparent text-center leading-none tracking-[-0.05em] tabular-nums outline-none placeholder:text-aco/50 mt-2 w-full" />
          <span className="mt-2 block text-sm text-aco">{tipo === "AJUSTE" ? `O sistema conta ${produto.estoque}` : `Vai ficar com ${produto.estoque + (Number(quantidade) || 0)}`}</span>
        </label>
        <input id="motivo" required value={motivo} onChange={(e) => setMotivo(e.target.value)} className={PANEL_INPUT_CLASS} placeholder="Motivo, por exemplo compra do mês" aria-label="Motivo" />
        <button type="submit" disabled={salvando} className="btn-tinta w-full justify-center">
          {salvando ? "Salvando…" : "Salvar"}
        </button>
      </form>
    </Janela>
  );
}
