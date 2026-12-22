"use client";

import { Janela } from "@/components/ui/janela";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { produtosApiUrl } from "@/lib/produtos-api";
import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type CategoriaFormProps = {
  tenantSlug: string;
  onClose: () => void;
  onSaved: () => void;
};

type CategoriaComUso = {
  id: string;
  nome: string;
  totalProdutos: number;
};

export function CategoriaForm({ tenantSlug, onClose, onSaved }: CategoriaFormProps) {
  const [nome, setNome] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [categorias, setCategorias] = useState<CategoriaComUso[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  const carregarCategorias = useCallback(async () => {
    try {
      const res = await fetch(produtosApiUrl(tenantSlug, "/categorias"));
      const data = await res.json();
      if (res.ok && Array.isArray(data.categorias)) {
        setCategorias(data.categorias);
      }
    } catch {
      /* lista vazia já cobre o caso de falha */
    } finally {
      setCarregando(false);
    }
  }, [tenantSlug]);

  useEffect(() => {
    void carregarCategorias();
  }, [carregarCategorias]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const res = await fetch(produtosApiUrl(tenantSlug, "/categorias"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao criar categoria.");
      toast.success("Categoria criada.");
      setNome("");
      await carregarCategorias();
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar categoria.");
    } finally {
      setSalvando(false);
    }
  }

  async function excluirCategoria(categoria: CategoriaComUso) {
    setExcluindoId(categoria.id);
    try {
      const res = await fetch(
        produtosApiUrl(tenantSlug, `/categorias/${categoria.id}`),
        { method: "DELETE" },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao excluir categoria.");
      toast.success("Categoria excluída.");
      await carregarCategorias();
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir categoria.");
    } finally {
      setExcluindoId(null);
    }
  }

  return (
    <Janela titulo="Categorias" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input id="catNome" name="nome" required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nova categoria" aria-label="Nova categoria" className={PANEL_INPUT_CLASS} />
        <button type="submit" disabled={salvando} className="btn-tinta shrink-0">
          {salvando ? "Criando…" : "Criar"}
        </button>
      </form>
      {carregando ? (
        <p className="py-10 text-center text-[15px] text-aco">Carregando…</p>
      ) : categorias.length === 0 ? (
        <p className="py-10 text-center text-[15px] text-aco">Nenhuma categoria ainda.</p>
      ) : (
        <ul className="-mx-2 mt-4 max-h-72 overflow-y-auto">
          {categorias.map((categoria) => {
            const emUso = categoria.totalProdutos > 0;
            return (
              <li key={categoria.id} className="linha-folha flex min-h-14 items-center gap-3 rounded-2xl px-2 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{categoria.nome}</span>
                  <span className="block text-sm text-aco">{emUso ? `${categoria.totalProdutos} ${categoria.totalProdutos > 1 ? "produtos" : "produto"}` : "Sem produtos"}</span>
                </span>
                {emUso ? null : (
                  <button type="button" disabled={excluindoId === categoria.id} onClick={() => excluirCategoria(categoria)} aria-label={`Excluir ${categoria.nome}`} className="grid size-10 shrink-0 place-items-center rounded-full text-aco hover:bg-[var(--trilho)] hover:text-foreground">
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Janela>
  );
}
