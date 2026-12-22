"use client";

import { CategoriaForm } from "@/components/tenant/produtos/categoria-form";
import { EstoqueModal } from "@/components/tenant/produtos/estoque-modal";
import {
  GatilhosCard,
  matchesGatilhoFiltro,
} from "@/components/tenant/produtos/gatilhos-card";
import { ProdutoCard } from "@/components/tenant/produtos/produto-card";
import { ReservasPanel } from "@/components/tenant/produtos/reservas-panel";
import styles from "@/components/tenant/produtos/produtos.module.css";
import type {
  AgendamentoDiaItem,
  CategoriaItem,
  GatilhoFiltro,
  MovimentacaoItem,
  ProdutoItem,
  ProdutosTab,
  ReservaItem,
  VendaItem,
} from "@/components/tenant/produtos/types";
import { VendaForm } from "@/components/tenant/produtos/venda-form";
import { formatarDataHora, formatarMoeda } from "@/lib/format";
import { produtosApiUrl } from "@/lib/produtos-api";
import { cn } from "@/lib/cn";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiFaixa } from "@/components/ui/kpi-faixa";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  AlertTriangle,
  BarChart3,
  Bookmark,
  FolderPlus,
  Package,
  PackageCheck,
  PackageOpen,
  Plus,
  Search,
  ShoppingCart,
  TrendingUp,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const POLL_INTERVAL_MS = 30_000;

const TABS: Array<{
  id: ProdutosTab;
  label: string;
  icon: typeof Package;
}> = [
  { id: "produtos", label: "Produtos", icon: Package },
  { id: "vendas", label: "Vendas", icon: ShoppingCart },
  { id: "reservas", label: "Reservas", icon: Bookmark },
  { id: "estoque", label: "Estoque", icon: BarChart3 },
];

type ProdutosPageProps = {
  tenantSlug: string;
  basePath: string;
};

function ListaMovimentos({ itens, comProduto }: { itens: MovimentacaoItem[]; comProduto?: boolean }) {
  if (itens.length === 0) return <p className="py-12 text-center text-[15px] text-aco">Nenhuma entrada ou saída ainda.</p>;
  return (
    <ul className="-mx-3 mt-4">
      {itens.map((m) => {
        const nome = m.tipo.charAt(0) + m.tipo.slice(1).toLowerCase();
        return (
          <li key={m.id} className="linha-folha flex items-center gap-4 rounded-2xl px-3 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{comProduto ? m.produtoNome : nome}</span>
              <span className="block truncate text-sm text-aco">{[comProduto ? nome : null, m.motivo].filter(Boolean).join(", ") || "Sem motivo anotado"}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[17px] tabular-nums tracking-[-0.02em]">{m.quantidade}</span>
              <span className="block text-sm text-aco">{formatarDataHora(new Date(m.criadoEm))}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function ProdutosPage({
  tenantSlug,
  basePath,
}: ProdutosPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const novoProdutoHref = resolveTenantHref(basePath, "/catalogo/produtos/novo");
  const [tab, setTab] = useState<ProdutosTab>("produtos");
  const [produtos, setProdutos] = useState<ProdutoItem[]>([]);
  const [categorias, setCategorias] = useState<CategoriaItem[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoItem[]>([]);
  const [vendas, setVendas] = useState<VendaItem[]>([]);
  const [agendamentosDia, setAgendamentosDia] = useState<AgendamentoDiaItem[]>([]);
  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [reservasPendentes, setReservasPendentes] = useState(0);
  const [busca, setBusca] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("");
  const [gatilhoFiltro, setGatilhoFiltro] = useState<GatilhoFiltro>(null);
  const [carregando, setCarregando] = useState(true);

  const [modalCategoria, setModalCategoria] = useState(false);
  const [modalVenda, setModalVenda] = useState<{
    agendamento?: AgendamentoDiaItem;
    produto?: ProdutoItem;
  } | null>(null);
  const [modalEstoque, setModalEstoque] = useState<ProdutoItem | null>(null);
  const [movimentacoesProduto, setMovimentacoesProduto] = useState<string | null>(null);

  const carregarProdutos = useCallback(async () => {
    try {
      const res = await fetch(
        produtosApiUrl(tenantSlug, "?movimentacoes=true&incluirInativos=true"),
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setProdutos(data.produtos);
      setCategorias(data.categorias);
      setMovimentacoes(data.movimentacoes ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar produtos.");
    }
  }, [tenantSlug]);

  const carregarVendas = useCallback(async () => {
    try {
      const [vRes, aRes] = await Promise.all([
        fetch(produtosApiUrl(tenantSlug, "/vendas")),
        fetch(produtosApiUrl(tenantSlug, "/vendas/dia")),
      ]);
      const vData = await vRes.json();
      const aData = await aRes.json();
      if (!vRes.ok) throw new Error(vData.error);
      if (!aRes.ok) throw new Error(aData.error);
      setVendas(vData.vendas);
      setAgendamentosDia(aData.agendamentos);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar vendas.");
    }
  }, [tenantSlug]);

  const carregarReservas = useCallback(async () => {
    try {
      const res = await fetch(produtosApiUrl(tenantSlug, "/reservas"));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setReservas(data.reservas);
      setReservasPendentes(data.pendentes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar reservas.");
    }
  }, [tenantSlug]);

  /** Já veio a primeira carga: depois disso a tela não pisca ao atualizar. */
  const [pronto, setPronto] = useState(false);
  const recarregarTudo = useCallback(async () => {
    setCarregando(true);
    await Promise.all([carregarProdutos(), carregarVendas(), carregarReservas()]);
    setCarregando(false);
    setPronto(true);
  }, [carregarProdutos, carregarVendas, carregarReservas]);

  useEffect(() => {
    recarregarTudo();
  }, [recarregarTudo]);

  useEffect(() => {
    if (searchParams.get("novo") === "1") {
      router.replace(novoProdutoHref);
    }
  }, [searchParams, router, novoProdutoHref]);

  useEffect(() => {
    const interval = setInterval(() => {
      carregarReservas();
      if (tab === "vendas") carregarVendas();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [tab, carregarReservas, carregarVendas]);

  const produtosAtivos = useMemo(
    () => produtos.filter((p) => p.ativo),
    [produtos],
  );

  const estoqueCritico = useMemo(
    () => produtosAtivos.filter((p) => p.estoque <= p.estoqueMinimo).length,
    [produtosAtivos],
  );

  const produtosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return produtos.filter((p) => {
      if (categoriaFiltro && p.categoriaId !== categoriaFiltro) return false;
      if (!matchesGatilhoFiltro(p, gatilhoFiltro)) return false;
      if (q && !p.nome.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [produtos, busca, categoriaFiltro, gatilhoFiltro]);

  const movsFiltradas = movimentacoesProduto
    ? movimentacoes.filter((m) => m.produtoId === movimentacoesProduto)
    : movimentacoes;

  async function alternarAtivoProduto(p: ProdutoItem) {
    const acao = p.ativo ? "desativar" : "reativar";
    if (!confirm(`${acao === "desativar" ? "Desativar" : "Reativar"} "${p.nome}"?`)) return;
    try {
      const res = await fetch(produtosApiUrl(tenantSlug, `/${p.id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ativo: !p.ativo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Erro ao ${acao}.`);
      toast.success(p.ativo ? "Produto desativado." : "Produto reativado.");
      recarregarTudo();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Erro ao ${acao}.`);
    }
  }

  async function excluirProduto(p: ProdutoItem) {
    if (!confirm(`Excluir "${p.nome}" permanentemente? Esta ação não pode ser desfeita.`)) return;
    try {
      const res = await fetch(produtosApiUrl(tenantSlug, `/${p.id}`), {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao excluir.");
      toast.success("Produto excluído.");
      await recarregarTudo();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir.");
    }
  }

  const modals = (
    <>
      {modalCategoria ? (
        <CategoriaForm
          tenantSlug={tenantSlug}
          onClose={() => setModalCategoria(false)}
          onSaved={carregarProdutos}
        />
      ) : null}

      {modalVenda ? (
        <VendaForm
          tenantSlug={tenantSlug}
          produtos={produtosAtivos}
          agendamento={modalVenda.agendamento}
          produtoInicial={modalVenda.produto}
          onClose={() => setModalVenda(null)}
          onSaved={recarregarTudo}
        />
      ) : null}

      {modalEstoque ? (
        <EstoqueModal
          tenantSlug={tenantSlug}
          produto={modalEstoque}
          onClose={() => setModalEstoque(null)}
          onSaved={recarregarTudo}
        />
      ) : null}
    </>
  );

  return (
    <div className={cn(styles.wrapper, "space-y-6")}>
      <KpiFaixa
        itens={[
          { rotulo: "Produtos ativos", valor: pronto ? produtosAtivos.length : "…", icone: <PackageCheck /> },
          { rotulo: "Vendas hoje", valor: pronto ? vendas.length : "…", icone: <TrendingUp /> },
          {
            rotulo: "Estoque crítico",
            valor: (
              <span className={cn(estoqueCritico > 0 && "plataforma-texto-perigo")}>
                {pronto ? estoqueCritico : "…"}
              </span>
            ),
            icone: <AlertTriangle />,
          },
        ]}
      />

      <nav role="tablist" aria-label="Abas de produtos" className="painel-abas rounded-xl border border-border bg-surface px-5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className="painel-aba"
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {t.id === "reservas" && reservasPendentes > 0 ? (
                <span
                  className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold"
                  style={{
                    background: "var(--accent)",
                    color: "var(--accent-contrast)",
                  }}
                >
                  {reservasPendentes}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {!pronto ? (
        <div className="grid animate-pulse gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Carregando">
          <div className="cartao h-72" />
          <div className="cartao h-72" />
          <div className="cartao h-72" />
        </div>
      ) : null}

      {pronto && tab === "produtos" ? (
        <>
          <GatilhosCard
            produtos={produtosAtivos}
            onFiltroEstoqueCritico={() => setGatilhoFiltro("estoque_critico")}
            onFiltroParado={() => setGatilhoFiltro("parado")}
            onPromocaoProduto={(p) => {
              router.push(
                resolveTenantHref(basePath, `/catalogo/produtos/${p.id}/editar`),
              );
            }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="topo-pilula flex min-h-11 min-w-52 items-center gap-2.5 px-4 text-[15px] max-sm:w-full">
              <Search className="size-4 shrink-0 text-aco" aria-hidden />
              <input type="search" placeholder="Buscar produto" aria-label="Buscar produto" value={busca} onChange={(e) => setBusca(e.target.value)} className="busca-lisa w-full min-w-0 bg-transparent outline-none" />
            </label>
            {categorias.length > 0 ? (
              <select value={categoriaFiltro} onChange={(e) => setCategoriaFiltro(e.target.value)} aria-label="Categoria" className="topo-pilula seletor min-h-11 cursor-pointer text-[15px]">
                <option value="">Todas as categorias</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            ) : null}
            {gatilhoFiltro ? (
              <button type="button" onClick={() => setGatilhoFiltro(null)} className="topo-pilula inline-flex min-h-11 items-center gap-2 px-4 text-[15px]">
                <X className="size-4" aria-hidden />
                Limpar filtro
              </button>
            ) : null}
            <button type="button" onClick={() => setModalCategoria(true)} className="topo-pilula inline-flex min-h-11 items-center gap-2 px-4 text-[15px] sm:ml-auto">
              <FolderPlus className="size-4" aria-hidden />
              Categorias
            </button>
          </div>

          {produtos.length === 0 && !carregando ? (
            <section className="cartao">
              <EmptyState icone={<PackageOpen />} titulo="Nenhum produto ainda" texto="Cadastre o primeiro pra vender no balcão." acao={<Button href={novoProdutoHref}>Adicionar produto</Button>} />
            </section>
          ) : produtosFiltrados.length === 0 && !carregando ? (
            <p className="cartao py-16 text-center text-[15px] text-aco">Nenhum produto com esses filtros.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {produtosFiltrados.map((p) => (
                <ProdutoCard
                  key={p.id}
                  produto={p}
                  onEditar={() => {
                    router.push(
                      resolveTenantHref(
                        basePath,
                        `/catalogo/produtos/${p.id}/editar`,
                      ),
                    );
                  }}
                  onVender={() => setModalVenda({ produto: p })}
                  onMovimentacoes={() =>
                    setMovimentacoesProduto(
                      movimentacoesProduto === p.id ? null : p.id,
                    )
                  }
                  onAjustarEstoque={() => setModalEstoque(p)}
                  onAlternarAtivo={() => alternarAtivoProduto(p)}
                  onExcluir={() => excluirProduto(p)}
                />
              ))}
            </ul>
          )}

          {movimentacoesProduto ? (
            <section className="cartao p-5 sm:p-6">
              <h3 className="text-xl font-medium tracking-[-0.03em]">Entradas e saídas de {produtos.find((x) => x.id === movimentacoesProduto)?.nome}</h3>
              <ListaMovimentos itens={movsFiltradas} />
            </section>
          ) : null}
        </>
      ) : null}

      {pronto && tab === "vendas" ? (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section className="cartao p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-medium tracking-[-0.03em]">Vendas de hoje</h2>
              <button type="button" onClick={() => setModalVenda({})} className="btn-tinta inline-flex items-center gap-2">
                <Plus className="size-4" aria-hidden />
                Nova venda
              </button>
            </div>
            <p className="mt-5 text-[46px] leading-none tracking-[-0.06em] tabular-nums">{formatarMoeda(vendas.reduce((a, v) => a + v.total, 0))}</p>
            {vendas.length === 0 ? (
              <p className="mt-3 text-[15px] text-aco">Nada vendido ainda hoje.</p>
            ) : (
              <ul className="-mx-3 mt-5">
                {vendas.map((v) => (
                  <li key={v.id} className="linha-folha flex items-center gap-4 rounded-2xl px-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">
                        {v.quantidade > 1 ? `${v.quantidade} ` : ""}
                        {v.produtoNome}
                      </span>
                      <span className="block truncate text-sm text-aco">{v.clienteNome ?? "Venda no balcão"}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[17px] tabular-nums tracking-[-0.02em]">{formatarMoeda(v.total)}</span>
                      <span className="block text-sm text-aco">{v.horario}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="cartao p-5 sm:p-6">
            <h2 className="flex min-h-11 items-center text-xl font-medium tracking-[-0.03em]">Atendidos hoje sem produto</h2>
            {agendamentosDia.length === 0 ? (
              <p className="py-12 text-center text-[15px] text-aco">Ninguém por enquanto.</p>
            ) : (
              <ul className="-mx-3 mt-2">
                {agendamentosDia.map((a) => (
                  <li key={a.id} className="linha-folha flex items-center gap-3 rounded-2xl px-3 py-2.5">
                    <AvatarIniciais nome={a.clienteNome} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{a.clienteNome}</span>
                      <span className="block truncate text-sm text-aco">
                        {a.servicoNome} às {a.horario}
                      </span>
                    </span>
                    <button type="button" onClick={() => setModalVenda({ agendamento: a })} className="btn-suave shrink-0">
                      Vender
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {pronto && tab === "reservas" ? (
        <ReservasPanel
          tenantSlug={tenantSlug}
          reservas={reservas}
          onAtualizado={carregarReservas}
        />
      ) : null}

      {pronto && tab === "estoque" ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="cartao p-5 sm:p-6">
            <h2 className="text-xl font-medium tracking-[-0.03em]">Na prateleira</h2>
            <ul className="-mx-3 mt-4">
              {/* O que está acabando vem primeiro. */}
              {[...produtosAtivos]
                .sort((x, y) => x.estoque / Math.max(1, x.estoqueMinimo) - y.estoque / Math.max(1, y.estoqueMinimo))
                .map((p) => {
                  const baixo = p.estoque <= p.estoqueMinimo;
                  return (
                    <li key={p.id} className="linha-folha flex items-center gap-4 rounded-2xl px-3 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-[15px] font-medium">{p.nome}</span>
                          <span className="shrink-0 text-[17px] tabular-nums tracking-[-0.02em]">{p.estoque}</span>
                        </span>
                        <span className="my-1.5 block h-2 overflow-hidden rounded-full bg-[var(--trilho)]" aria-hidden>
                          <span className={cn("block h-full rounded-full", baixo ? "bg-[var(--pop)]" : "bg-[var(--accent)]")} style={{ width: `${Math.min(100, (p.estoque / Math.max(1, p.estoqueMinimo * 3)) * 100)}%` }} />
                        </span>
                        <span className={cn("block text-sm", baixo ? "font-medium" : "text-aco")}>{p.estoque === 0 ? "Acabou" : baixo ? `Hora de repor, o mínimo é ${p.estoqueMinimo}` : `Mínimo ${p.estoqueMinimo}`}</span>
                      </span>
                      <button type="button" onClick={() => setModalEstoque(p)} className="btn-suave shrink-0">
                        Ajustar
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
          <section className="cartao p-5 sm:p-6">
            <h2 className="text-xl font-medium tracking-[-0.03em]">Entradas e saídas</h2>
            <ListaMovimentos itens={movimentacoes} comProduto />
          </section>
        </div>
      ) : null}

      {modals}
    </div>
  );
}
