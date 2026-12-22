"use client";

import { CategoriaForm } from "@/components/tenant/produtos/categoria-form";
import type { CategoriaItem, ProdutoItem } from "@/components/tenant/produtos/types";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { Switch } from "@/components/ui/switch";
import { formatarMoeda } from "@/lib/format";
import { produtosApiUrl } from "@/lib/produtos-api";
import { cn } from "@/lib/cn";
import { Camera, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

type ProdutoFormProps = {
  tenantSlug: string;
  produto?: ProdutoItem | null;
  categorias: CategoriaItem[];
  cancelHref: string;
  focoPromocao?: boolean;
};

export function ProdutoForm({
  tenantSlug,
  produto,
  categorias: categoriasIniciais,
  cancelHref,
  focoPromocao = false,
}: ProdutoFormProps) {
  const isEdit = Boolean(produto);
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [salvando, setSalvando] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [modalCategoria, setModalCategoria] = useState(false);
  const [categorias, setCategorias] = useState(categoriasIniciais);
  const [foto, setFoto] = useState(produto?.foto ?? "");
  const [nome, setNome] = useState(produto?.nome ?? "");
  const [descricao, setDescricao] = useState(produto?.descricao ?? "");
  const [categoriaId, setCategoriaId] = useState(produto?.categoriaId ?? "");
  const [precoVenda, setPrecoVenda] = useState(String(produto?.precoVenda ?? ""));
  const [precoCusto, setPrecoCusto] = useState(
    produto?.precoCusto != null ? String(produto.precoCusto) : "",
  );
  const [promoAtiva, setPromoAtiva] = useState(
    Boolean(produto?.precoPromo) || focoPromocao,
  );
  const [precoPromo, setPrecoPromo] = useState(
    produto?.precoPromo != null ? String(produto.precoPromo) : "",
  );
  const [promoInicio, setPromoInicio] = useState(
    produto?.promoInicio?.slice(0, 10) ?? "",
  );
  const [promoFim, setPromoFim] = useState(produto?.promoFim?.slice(0, 10) ?? "");
  const [estoque, setEstoque] = useState(String(produto?.estoque ?? 0));
  const [estoqueMinimo, setEstoqueMinimo] = useState(
    String(produto?.estoqueMinimo ?? 5),
  );
  const [linkexterno, setLinkexterno] = useState(produto?.linkexterno ?? "");

  const margem = useMemo(() => {
    const v = Number(precoVenda);
    const c = Number(precoCusto);
    if (!precoCusto || !Number.isFinite(v) || !Number.isFinite(c) || v <= 0) return null;
    return Math.round(((v - c) / v) * 100);
  }, [precoVenda, precoCusto]);

  useEffect(() => {
    if (focoPromocao) {
      setPromoAtiva(true);
      document.getElementById("precoPromo")?.focus();
    }
  }, [focoPromocao]);

  /** Desligar tira o preço promocional de verdade, não só da tela. */
  function alternarPromo(ligar: boolean) {
    setPromoAtiva(ligar);
    if (ligar) return;
    setPrecoPromo("");
    setPromoInicio("");
    setPromoFim("");
  }

  async function handleUpload(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(produtosApiUrl(tenantSlug, "/upload"), {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro no upload.");
      setFoto(data.path);
      toast.success("Foto enviada.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro no upload.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const body = {
        nome,
        descricao,
        foto: foto || null,
        linkexterno,
        categoriaId: categoriaId || null,
        precoVenda: Number(precoVenda),
        precoCusto: precoCusto ? Number(precoCusto) : null,
        precoPromo: precoPromo ? Number(precoPromo) : null,
        promoInicio: promoInicio || null,
        promoFim: promoFim || null,
        estoque: Number(estoque),
        estoqueMinimo: Number(estoqueMinimo),
      };

      const url = isEdit
        ? produtosApiUrl(tenantSlug, `/${produto!.id}`)
        : produtosApiUrl(tenantSlug);

      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao salvar.");

      toast.success(isEdit ? "Produto atualizado." : "Produto criado.");
      router.push(cancelHref);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="config-corpo grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid min-w-0 gap-4">
          <section className="cartao p-6 text-center sm:p-9">
            <input
              id="nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              placeholder="Nome do produto"
              aria-label="Nome do produto"
              autoComplete="off"
              className="busca-lisa nome-grande w-full min-w-0 bg-transparent text-center leading-tight tracking-[-0.045em] outline-none placeholder:text-aco/50"
            />
            <div role="group" aria-label="Categoria" className="mt-5 flex flex-wrap justify-center gap-2">
              {categorias.map((c) => (
                <button key={c.id} type="button" aria-pressed={categoriaId === c.id} onClick={() => setCategoriaId(categoriaId === c.id ? "" : c.id)} className="escolha">
                  {c.nome}
                </button>
              ))}
              <button type="button" onClick={() => setModalCategoria(true)} className="btn-suave inline-flex items-center gap-2">
                <Plus className="size-4" aria-hidden />
                Categoria
              </button>
            </div>
          </section>

          <section className="cartao p-5 sm:p-7">
            <h2 className="text-xl font-medium tracking-[-0.03em]">Preço</h2>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <label className="block rounded-[22px] bg-[var(--trilho)] px-5 pb-4 pt-5 text-center">
                <span className="block text-sm text-aco">Você vende por</span>
                <span className="mt-1 flex items-baseline justify-center gap-1.5">
                  <span className="text-aco">R$</span>
                  <input id="precoVenda" type="number" min="0" step="0.01" inputMode="decimal" required value={precoVenda} onChange={(e) => setPrecoVenda(e.target.value)} placeholder="0" style={{ width: `${Math.max(1, precoVenda.length) + 0.6}ch` }} className="busca-lisa numero-medio sem-setas min-w-0 bg-transparent text-left tracking-[-0.04em] tabular-nums outline-none placeholder:text-aco/50" />
                </span>
              </label>
              <label className="block rounded-[22px] bg-[var(--trilho)] px-5 pb-4 pt-5 text-center">
                <span className="block text-sm text-aco">Você paga</span>
                <span className="mt-1 flex items-baseline justify-center gap-1.5">
                  <span className="text-aco">R$</span>
                  <input id="precoCusto" type="number" min="0" step="0.01" inputMode="decimal" value={precoCusto} onChange={(e) => setPrecoCusto(e.target.value)} placeholder="0" style={{ width: `${Math.max(1, precoCusto.length) + 0.6}ch` }} className="busca-lisa numero-medio sem-setas min-w-0 bg-transparent text-left tracking-[-0.04em] tabular-nums outline-none placeholder:text-aco/50" />
                </span>
              </label>
            </div>
            {margem != null ? (
              <p className={cn("mt-4 text-center text-[15px]", margem < 0 ? "text-error" : "text-aco")}>
                {margem < 0 ? "Assim você vende no prejuízo" : `Sobram ${formatarMoeda(Number(precoVenda) - Number(precoCusto))} por unidade, ${margem}%`}
              </p>
            ) : null}
            <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 text-[15px] font-medium">
              Está em promoção
              <Switch checked={promoAtiva} onCheckedChange={alternarPromo} />
            </label>
            {promoAtiva ? (
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <label className="block rounded-[22px] bg-[var(--trilho)] px-5 pb-4 pt-5 text-center">
                <span className="block text-sm text-aco">Por quanto</span>
                <span className="mt-1 flex items-baseline justify-center gap-1.5">
                  <span className="text-aco">R$</span>
                  <input id="precoPromo" type="number" min="0" step="0.01" inputMode="decimal" value={precoPromo} onChange={(e) => setPrecoPromo(e.target.value)} placeholder="0" style={{ width: `${Math.max(1, precoPromo.length) + 0.6}ch` }} className="busca-lisa numero-medio sem-setas min-w-0 bg-transparent text-left tracking-[-0.04em] tabular-nums outline-none placeholder:text-aco/50" />
                </span>
              </label>
                <label className="block rounded-[22px] bg-[var(--trilho)] p-4 text-center">
                  <span className="block text-sm text-aco">Começa</span>
                  <input id="promoInicio" type="date" value={promoInicio} onChange={(e) => setPromoInicio(e.target.value)} className="conta-campo mt-1.5 w-full text-center" />
                </label>
                <label className="block rounded-[22px] bg-[var(--trilho)] p-4 text-center">
                  <span className="block text-sm text-aco">Termina</span>
                  <input id="promoFim" type="date" value={promoFim} onChange={(e) => setPromoFim(e.target.value)} className="conta-campo mt-1.5 w-full text-center" />
                </label>
              </div>
            ) : null}
          </section>

          <section className="cartao p-5 sm:p-7">
            <h2 className="text-xl font-medium tracking-[-0.03em]">Estoque</h2>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <label className="block rounded-[22px] bg-[var(--trilho)] px-5 pb-4 pt-5 text-center">
                <span className="block text-sm text-aco">Tem agora</span>
                <span className="mt-1 flex items-baseline justify-center gap-1.5">
                  
                  <input id="estoque" type="number" min="0" step="1" inputMode="decimal" required value={estoque} onChange={(e) => setEstoque(e.target.value)} placeholder="0" style={{ width: `${Math.max(1, estoque.length) + 0.6}ch` }} className="busca-lisa numero-medio sem-setas min-w-0 bg-transparent text-center tracking-[-0.04em] tabular-nums outline-none placeholder:text-aco/50" />
                </span>
              </label>
              <label className="block rounded-[22px] bg-[var(--trilho)] px-5 pb-4 pt-5 text-center">
                <span className="block text-sm text-aco">Avisar quando chegar em</span>
                <span className="mt-1 flex items-baseline justify-center gap-1.5">
                  
                  <input id="estoqueMinimo" type="number" min="0" step="1" inputMode="decimal" required value={estoqueMinimo} onChange={(e) => setEstoqueMinimo(e.target.value)} placeholder="0" style={{ width: `${Math.max(1, estoqueMinimo.length) + 0.6}ch` }} className="busca-lisa numero-medio sem-setas min-w-0 bg-transparent text-center tracking-[-0.04em] tabular-nums outline-none placeholder:text-aco/50" />
                </span>
              </label>
            </div>
          </section>

          <section className="cartao p-5 sm:p-7">
            <h2 className="text-xl font-medium tracking-[-0.03em]">No site</h2>
            <textarea id="descricao" rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Descrição, se quiser" aria-label="Descrição" className={cn(PANEL_INPUT_CLASS, "mt-5")} />
            <input id="linkexterno" type="url" value={linkexterno} onChange={(e) => setLinkexterno(e.target.value)} placeholder="Link pra comprar fora, se tiver" aria-label="Link externo" className={cn(PANEL_INPUT_CLASS, "mt-2")} />
          </section>
        </div>

        <aside className="grid gap-3 lg:sticky lg:top-24">
          <article className="cartao p-2 text-center">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUpload(file);
              }}
            />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label={foto ? "Trocar a foto" : "Colocar uma foto"} className="block w-full overflow-hidden rounded-[22px] bg-[var(--trilho)] text-aco transition-colors hover:bg-[var(--suave)]">
              {foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto} alt="" className="aspect-[4/3] w-full object-cover" />
              ) : (
                <span className="grid aspect-[4/3] w-full place-content-center justify-items-center gap-2 text-[15px]">
                  <Camera className="size-9" strokeWidth={1.4} aria-hidden />
                  {uploading ? "Enviando…" : "Foto, até 2 MB"}
                </span>
              )}
            </button>
            <div className="px-3 pb-5 pt-5">
              <p className="text-pretty text-xl font-medium tracking-[-0.03em]">{nome.trim() || "Nome do produto"}</p>
              <p className="mt-3 text-[32px] leading-none tracking-[-0.045em] tabular-nums">{formatarMoeda(Number(promoAtiva && precoPromo ? precoPromo : precoVenda) || 0)}</p>
              {promoAtiva && precoPromo ? <s className="mt-1.5 block text-[15px] text-aco">{formatarMoeda(Number(precoVenda) || 0)}</s> : null}
            </div>
          </article>
          <button type="submit" disabled={salvando || uploading} className="btn-tinta w-full justify-center">
            {salvando ? "Salvando…" : isEdit ? "Salvar" : "Criar produto"}
          </button>
          <button type="button" onClick={() => router.push(cancelHref)} className="min-h-11 text-[15px] text-aco hover:text-foreground">
            Cancelar
          </button>
        </aside>
      </form>

      {modalCategoria ? (
        <CategoriaForm
          tenantSlug={tenantSlug}
          onClose={() => setModalCategoria(false)}
          onSaved={async () => {
            try {
              const res = await fetch(produtosApiUrl(tenantSlug));
              const data = await res.json();
              if (res.ok && Array.isArray(data.categorias)) {
                setCategorias(data.categorias);
              }
            } catch {
              /* lista local já cobre o caso feliz do CategoriaForm */
            }
          }}
        />
      ) : null}
    </>
  );
}
