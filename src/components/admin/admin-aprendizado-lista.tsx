"use client";

import {
  definirModuloAtivo,
  excluirModulo,
  reordenarModulos,
} from "@/actions/admin/aprendizado";
import {
  LEARNING_PAINEL_OPTIONS,
  hrefAdminAprendizado,
  labelLearningPainel,
  type LearningPainelValue,
} from "@/lib/learning-paineis";
import type { NichoValue } from "@/lib/nicho";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

type ModuloItem = {
  id: string;
  titulo: string;
  painel: string;
  ativo: boolean;
  ordem: number;
  totalVideos: number;
};

type AdminAprendizadoListaProps = {
  modulos: ModuloItem[];
  painelAtivo: LearningPainelValue | null;
  nichoAtivo: NichoValue;
  buscaInicial?: string;
};

export function AdminAprendizadoLista({
  modulos,
  painelAtivo,
  nichoAtivo,
  buscaInicial = "",
}: AdminAprendizadoListaProps) {
  const router = useRouter();
  const [ordemOtimista, setOrdemOtimista] = useState<string[] | null>(null);
  const [ativoOverride, setAtivoOverride] = useState<Record<string, boolean>>(
    {},
  );
  const [removidos, setRemovidos] = useState<Set<string>>(new Set());
  const [arrastandoId, setArrastandoId] = useState<string | null>(null);
  const [busca, setBusca] = useState(buscaInicial);
  const [, startTransition] = useTransition();

  const reordenavel = painelAtivo !== null && busca.trim().length === 0;

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return modulos
      .filter((m) => !removidos.has(m.id))
      .filter((m) =>
        termo ? m.titulo.toLowerCase().includes(termo) : true,
      );
  }, [modulos, removidos, busca]);
  const listaOrdenada = ordemOtimista
    ? [
        ...ordemOtimista
          .map((id) => visiveis.find((m) => m.id === id))
          .filter((m): m is ModuloItem => Boolean(m)),
        ...visiveis.filter((m) => !ordemOtimista.includes(m.id)),
      ]
    : visiveis;

  function mudarFiltro(valor: string) {
    setOrdemOtimista(null);
    router.push(
      hrefAdminAprendizado({
        nicho: nichoAtivo,
        painel: valor || null,
      }),
    );
  }

  function onDrop(targetId: string) {
    if (!reordenavel || !arrastandoId || arrastandoId === targetId) return;

    const baseIds = (ordemOtimista ?? listaOrdenada.map((m) => m.id)).slice();
    const fromIndex = baseIds.indexOf(arrastandoId);
    const toIndex = baseIds.indexOf(targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const [movidoId] = baseIds.splice(fromIndex, 1);
    baseIds.splice(toIndex, 0, movidoId);
    setOrdemOtimista(baseIds);
    setArrastandoId(null);

    startTransition(async () => {
      const result = await reordenarModulos(baseIds);
      if (!result.success) toast.error(result.message);
    });
  }

  async function alternarAtivo(modulo: ModuloItem) {
    const ativoAtual = ativoOverride[modulo.id] ?? modulo.ativo;
    const novoAtivo = !ativoAtual;
    setAtivoOverride((atual) => ({ ...atual, [modulo.id]: novoAtivo }));

    const result = await definirModuloAtivo(modulo.id, novoAtivo);
    if (!result.success) {
      toast.error(result.message);
      setAtivoOverride((atual) => ({ ...atual, [modulo.id]: ativoAtual }));
    }
  }

  async function excluir(modulo: ModuloItem) {
    if (
      !confirm(
        `Excluir o módulo "${modulo.titulo}"? Os vídeos e o progresso dos usuários serão apagados.`,
      )
    ) {
      return;
    }

    const result = await excluirModulo(modulo.id);
    if (!result.success) {
      toast.error(result.message);
      return;
    }
    toast.success(result.message);
    setRemovidos((atual) => new Set(atual).add(modulo.id));
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar módulo…"
            className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-9 text-sm outline-none focus:border-[#1F5C3F]"
          />
          {busca ? (
            <button
              type="button"
              onClick={() => setBusca("")}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-foreground/10 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <label className="text-sm font-medium text-muted" htmlFor="painel-filtro">
          Painel
        </label>
        <select
          id="painel-filtro"
          value={painelAtivo ?? ""}
          onChange={(e) => mudarFiltro(e.target.value)}
          className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
        >
          <option value="">Todos</option>
          {LEARNING_PAINEL_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {painelAtivo === null && listaOrdenada.length > 1 ? (
          <p className="text-xs text-muted">
            Selecione um painel para reordenar os módulos.
          </p>
        ) : null}
      </div>

      {listaOrdenada.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          {nichoAtivo === "PETSHOP"
            ? "Cadastre o conteúdo de como funciona para Petshop"
            : `Nenhum módulo cadastrado${painelAtivo ? " para este painel" : ""} ainda.`}
        </p>
      ) : (
        <ul className="space-y-2">
          {listaOrdenada.map((modulo) => {
            const ativo = ativoOverride[modulo.id] ?? modulo.ativo;

            return (
              <li
                key={modulo.id}
                draggable={reordenavel}
                onDragStart={() => setArrastandoId(modulo.id)}
                onDragOver={(e) => reordenavel && e.preventDefault()}
                onDrop={() => onDrop(modulo.id)}
                className={`flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 transition-opacity ${
                  arrastandoId === modulo.id ? "opacity-50" : ""
                }`}
              >
                {reordenavel ? (
                  <span className="cursor-grab select-none text-muted" aria-hidden>
                    ⠿
                  </span>
                ) : null}
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/aprendizado/${modulo.id}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {modulo.titulo}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted">
                    {labelLearningPainel(modulo.painel)} · {modulo.totalVideos}{" "}
                    vídeo{modulo.totalVideos === 1 ? "" : "s"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => alternarAtivo(modulo)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  {ativo ? "Ativo" : "Inativo"}
                </button>
                <Link
                  href={`/admin/aprendizado/${modulo.id}`}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  Editar
                </Link>
                <button
                  type="button"
                  onClick={() => excluir(modulo)}
                  className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-500"
                >
                  Excluir
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
