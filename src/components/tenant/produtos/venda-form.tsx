"use client";

import type { AgendamentoDiaItem, ProdutoItem } from "@/components/tenant/produtos/types";
import { Janela } from "@/components/ui/janela";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { formatarMoeda } from "@/lib/format";
import { produtosApiUrl } from "@/lib/produtos-api";
import { Minus, Package, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type VendaFormProps = {
  tenantSlug: string;
  produtos: ProdutoItem[];
  agendamento?: AgendamentoDiaItem | null;
  produtoInicial?: ProdutoItem | null;
  onClose: () => void;
  onSaved: () => void;
};

export function VendaForm({
  tenantSlug,
  produtos,
  agendamento,
  produtoInicial,
  onClose,
  onSaved,
}: VendaFormProps) {
  const [busca, setBusca] = useState("");
  const [produtoId, setProdutoId] = useState(produtoInicial?.id ?? "");
  const [variacaoId, setVariacaoId] = useState("");
  const [quantidade, setQuantidade] = useState(1);
  const [precoUnitario, setPrecoUnitario] = useState(
    produtoInicial ? produtoInicial.precoAtual : 0,
  );
  const [clienteNome, setClienteNome] = useState(agendamento?.clienteNome ?? "");
  const [salvando, setSalvando] = useState(false);

  const produto = produtos.find((p) => p.id === produtoId);
  const variacoes = produto?.variacoes ?? [];
  const total = quantidade * (Number(precoUnitario) || 0);

  const produtosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return produtos.filter((p) => p.ativo && p.estoque > 0);
    return produtos.filter(
      (p) => p.ativo && p.estoque > 0 && p.nome.toLowerCase().includes(q),
    );
  }, [produtos, busca]);

  // Quem abre a venda pelo cartão já vê o produto escolhido no topo da lista.
  const [primeiroId] = useState(produtoId);
  const listaProdutos = [...produtosFiltrados].sort((a, b) => Number(b.id === primeiroId) - Number(a.id === primeiroId));

  function selecionarProduto(p: ProdutoItem) {
    setProdutoId(p.id);
    setVariacaoId("");
    setPrecoUnitario(p.precoAtual);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!produtoId) {
      toast.error("Selecione um produto.");
      return;
    }
    setSalvando(true);
    try {
      const res = await fetch(produtosApiUrl(tenantSlug, "/vendas"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produtoId,
          variacaoId: variacaoId || null,
          agendamentoId: agendamento?.id ?? null,
          clienteId: agendamento?.clienteId ?? null,
          clienteNome: clienteNome || null,
          quantidade,
          precoUnitario: Number(precoUnitario),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao registrar venda.");
      toast.success("Venda registrada.");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao registrar venda.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Janela titulo={agendamento ? `Venda para ${agendamento.clienteNome}` : "Nova venda"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid gap-5">
        <div>
          <input type="search" placeholder="Buscar produto" aria-label="Buscar produto" value={busca} onChange={(e) => setBusca(e.target.value)} className={PANEL_INPUT_CLASS} />
          <div role="group" aria-label="Produto" className="-mx-2 mt-2 max-h-56 overflow-y-auto">
            {listaProdutos.map((p) => (
              <button key={p.id} type="button" aria-pressed={produtoId === p.id} onClick={() => selecionarProduto(p)} className="flex w-full items-center gap-3 rounded-[22px] p-2 text-left transition-colors hover:bg-[var(--trilho)] aria-pressed:bg-foreground aria-pressed:text-[var(--background)]">
                <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-[var(--trilho)] text-aco">
                  {p.foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.foto} alt="" className="size-full object-cover" />
                  ) : (
                    <Package className="size-5" strokeWidth={1.5} aria-hidden />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{p.nome}</span>
                <span className="shrink-0 pr-2 text-[15px] tabular-nums">{formatarMoeda(p.precoAtual)}</span>
              </button>
            ))}
          </div>
        </div>

        {variacoes.length > 0 ? (
          <select
            value={variacaoId}
            aria-label="Variação"
            onChange={(e) => {
              setVariacaoId(e.target.value);
              const v = variacoes.find((x) => x.id === e.target.value);
              if (v?.precoVenda != null) setPrecoUnitario(v.precoVenda);
            }}
            className={PANEL_INPUT_CLASS}
          >
            <option value="">Padrão</option>
            {variacoes.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nome} ({v.estoque} em estoque)
              </option>
            ))}
          </select>
        ) : null}

        {!agendamento ? <input type="text" placeholder="Nome do cliente, se quiser" aria-label="Nome do cliente" value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} className={PANEL_INPUT_CLASS} /> : null}

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-[22px] bg-[var(--trilho)] p-4 text-center">
            <span className="text-sm text-aco">Quantidade</span>
            <span className="mt-1 flex items-center justify-between">
              <button type="button" aria-label="Menos" onClick={() => setQuantidade((q) => Math.max(1, q - 1))} className="grid size-10 place-items-center rounded-full bg-surface">
                <Minus className="size-4" aria-hidden />
              </button>
              <span className="text-[26px] tabular-nums tracking-[-0.04em]" aria-live="polite">
                {quantidade}
              </span>
              <button type="button" aria-label="Mais" onClick={() => setQuantidade((q) => q + 1)} className="grid size-10 place-items-center rounded-full bg-surface">
                <Plus className="size-4" aria-hidden />
              </button>
            </span>
          </div>
          <label className="rounded-[22px] bg-[var(--trilho)] p-4 text-center">
            <span className="text-sm text-aco">Preço de cada</span>
            <span className="conta-campo mt-1 flex items-center gap-1">
              <span className="text-aco">R$</span>
              <input id="precoUnitario" type="number" step="0.01" min="0" value={precoUnitario} onChange={(e) => setPrecoUnitario(Number(e.target.value))} className="busca-lisa sem-setas w-full min-w-0 bg-transparent text-right tabular-nums outline-none" />
            </span>
          </label>
        </div>

        <button type="submit" disabled={salvando} className="btn-tinta w-full justify-center">
          {salvando ? "Registrando…" : `Vender por ${formatarMoeda(total)}`}
        </button>
      </form>
    </Janela>
  );
}
