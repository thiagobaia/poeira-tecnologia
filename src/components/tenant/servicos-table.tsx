"use client";

import {
  alternarStatusServico,
  atualizarPrecoServico,
  excluirServico,
} from "@/actions/tenant/servicos";
import { ServicoExcluirModal } from "@/components/tenant/servico-excluir-modal";
import { Button } from "@/components/ui/button";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import {
  PremiumPagination,
  usePremiumPagination,
} from "@/components/ui/premium-pagination";
import { Switch } from "@/components/ui/switch";
import {
  formatarMoedaDigitando,
  moedaDigitosParaNumero,
  numeroParaMoedaDigitos,
} from "@/lib/currency-input";
import { formatarDuracao, formatarMoeda } from "@/lib/format";
import {
  SERVICO_CATEGORIAS_PADRAO,
  ServicoIconVisual,
} from "@/lib/servico-icons";
import { resolveTenantHref } from "@/lib/tenant-href";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { RowMenu } from "@/components/ui/row-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

type ServicoItem = {
  id: string;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  iconeSlug: string | null;
  imagemUrl: string | null;
  duracaoMinutos: number;
  tipo?: string;
  preco: string;
  ativo: boolean;
};

type ServicosTableProps = {
  tenantSlug: string;
  basePath: string;
  servicos: ServicoItem[];
};

type FiltroCategoriaServico = "todos" | string;

/** Preço direto na linha: clica, digita, Enter (ou sai do campo) salva. */
function PrecoNaLinha({ tenantSlug, servico }: { tenantSlug: string; servico: ServicoItem }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [digitos, setDigitos] = useState(() => numeroParaMoedaDigitos(servico.preco));
  const [salvando, startSalvar] = useTransition();

  function salvar() {
    const novo = moedaDigitosParaNumero(digitos);
    setEditando(false);
    if (novo === Number(servico.preco)) return;
    startSalvar(async () => {
      const r = await atualizarPrecoServico(tenantSlug, servico.id, novo);
      if (r.success) {
        toast.success(r.message);
        router.refresh();
      } else {
        toast.error(r.message);
        setDigitos(numeroParaMoedaDigitos(servico.preco));
      }
    });
  }

  if (editando) {
    return (
      <span className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
        <input
          autoFocus
          inputMode="numeric"
          aria-label={`Preço de ${servico.nome}`}
          value={formatarMoedaDigitando(digitos)}
          onChange={(e) => setDigitos(e.target.value.replace(/\D/g, ""))}
          onFocus={(e) => e.target.select()}
          onBlur={salvar}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            else if (e.key === "Escape") {
              setDigitos(numeroParaMoedaDigitos(servico.preco));
              setEditando(false);
            }
          }}
          className={cn(PANEL_INPUT_CLASS, "mx-auto !w-32 text-center tabular-nums")}
        />
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={salvando}
      onClick={(e) => {
        e.stopPropagation();
        setEditando(true);
      }}
      title="Mudar preço"
      className="max-w-full rounded-full px-3 py-1 text-[22px] tracking-[-0.04em] tabular-nums hover:bg-[var(--trilho)] sm:text-[26px]"
    >
      {Number(servico.preco) > 0 ? formatarMoeda(servico.preco) : "A definir"}
    </button>
  );
}

function buildCategoriaChips(servicos: ServicoItem[]) {
  const contagem = new Map<string, number>();

  for (const servico of servicos) {
    const categoria = servico.categoria?.trim();
    if (!categoria) {
      continue;
    }

    contagem.set(categoria, (contagem.get(categoria) ?? 0) + 1);
  }

  const padrao = SERVICO_CATEGORIAS_PADRAO.filter((categoria) =>
    contagem.has(categoria),
  );
  const customizadas = [...contagem.keys()]
    .filter(
      (categoria) =>
        !SERVICO_CATEGORIAS_PADRAO.includes(
          categoria as (typeof SERVICO_CATEGORIAS_PADRAO)[number],
        ),
    )
    .sort((a, b) => a.localeCompare(b, "pt-BR"));

  return [...padrao, ...customizadas].map((categoria) => ({
    value: categoria,
    label: categoria,
    count: contagem.get(categoria) ?? 0,
  }));
}

function ServicosCatalogo({
  tenantSlug,
  basePath,
  servicos,
  filtroCategoria,
}: {
  tenantSlug: string;
  basePath: string;
  servicos: ServicoItem[];
  filtroCategoria: FiltroCategoriaServico;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  const servicosFiltrados = useMemo(() => {
    if (filtroCategoria === "todos") {
      return servicos;
    }

    return servicos.filter((servico) => servico.categoria === filtroCategoria);
  }, [servicos, filtroCategoria]);

  const pagination = usePremiumPagination(servicosFiltrados);
  const servicoExcluindo = servicos.find((s) => s.id === excluindoId);

  function handleToggleStatus(servicoId: string) {
    startTransition(async () => {
      const result = await alternarStatusServico(tenantSlug, servicoId);

      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }

  function handleConfirmarExclusao() {
    if (!excluindoId) {
      return;
    }

    startTransition(async () => {
      const result = await excluirServico(tenantSlug, excluindoId);

      if (result.success) {
        toast.success(result.message);
        setExcluindoId(null);
        router.refresh();
        return;
      }

      toast.error(result.message);
      setExcluindoId(null);
    });
  }

  if (servicos.length === 0) {
    return (
      <section className="cartao">
      <EmptyState
        titulo="Nenhum serviço cadastrado ainda"
        texto="Cadastre o primeiro: ele aparece na agenda e no seu site."
        acao={
          <Button href={resolveTenantHref(basePath, "/catalogo/servicos/novo")}>
            Cadastrar primeiro serviço
          </Button>
        }
      />
      </section>
    );
  }

  return (
    <>
      {servicosFiltrados.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-aco">
          Nenhum serviço nesta categoria.
        </p>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {pagination.paginatedItems.map((servico) => {
              const editar = resolveTenantHref(basePath, `/catalogo/servicos/${servico.id}/editar`);
              return (
                <li key={servico.id} className="cartao group relative flex min-w-0 flex-col p-2">
                  <Link href={editar} aria-label={`Editar ${servico.nome}`} className="block overflow-hidden rounded-[22px] bg-[var(--trilho)]">
                    <ServicoIconVisual
                      iconeSlug={servico.iconeSlug}
                      imagemUrl={servico.imagemUrl}
                      nome={servico.nome}
                      className={cn("servico-capa", !servico.ativo && "opacity-40 grayscale")}
                    />
                  </Link>
                  <span className="absolute right-4 top-4 rounded-full bg-surface">
                    <RowMenu
                      label={`Ações de ${servico.nome}`}
                      itens={[
                        { label: "Editar", href: editar },
                        { label: "Excluir", destrutivo: true, disabled: isPending, onSelect: () => setExcluindoId(servico.id) },
                      ]}
                    />
                  </span>
                  <div className="flex flex-1 flex-col px-2 pb-3 pt-4 text-center">
                    <p className="text-balance text-[17px] font-medium leading-snug tracking-[-0.015em]">{servico.nome}</p>
                    <p className="mt-0.5 text-[15px] text-aco">{servico.tipo === "HOSPEDAGEM" ? "por noite" : servico.tipo === "CRECHE" ? "por dia" : formatarDuracao(servico.duracaoMinutos)}</p>
                    <div className="mt-auto pt-3">
                      <PrecoNaLinha key={servico.preco} tenantSlug={tenantSlug} servico={servico} />
                    </div>
                    <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-center gap-2.5 text-sm text-aco">
                      <Switch checked={servico.ativo} disabled={isPending} onCheckedChange={() => handleToggleStatus(servico.id)} aria-label={`${servico.nome} aparece pra agendar`} />
                      {servico.ativo ? "Ativo" : "Pausado"}
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>

          <PremiumPagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            onPrevious={pagination.goToPrevious}
            onNext={pagination.goToNext}
          />
        </>
      )}

      {servicoExcluindo ? (
        <ServicoExcluirModal
          nome={servicoExcluindo.nome}
          onConfirm={handleConfirmarExclusao}
          onCancel={() => setExcluindoId(null)}
          isPending={isPending}
        />
      ) : null}
    </>
  );
}

export function ServicosTable({
  tenantSlug,
  basePath,
  servicos,
}: ServicosTableProps) {
  const [filtroCategoria, setFiltroCategoria] =
    useState<FiltroCategoriaServico>("todos");

  const chipsCategoria = useMemo(
    () => [
      { value: "todos" as const, label: "Todos", count: servicos.length },
      ...buildCategoriaChips(servicos),
    ],
    [servicos],
  );

  return (
    <div>
      {chipsCategoria.length > 2 ? (
        <div role="group" aria-label="Categoria" className="mb-4 flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {chipsCategoria.map((c) => (
            <button key={c.value} type="button" aria-pressed={filtroCategoria === c.value} onClick={() => setFiltroCategoria(c.value)} className="escolha assunto shrink-0">
              {c.label}
              <span className="tabular-nums opacity-60">{c.count}</span>
            </button>
          ))}
        </div>
      ) : null}

      <ServicosCatalogo
        tenantSlug={tenantSlug}
        basePath={basePath}
        servicos={servicos}
        filtroCategoria={filtroCategoria}
      />
    </div>
  );
}
