"use client";

import { AdminList } from "@/components/admin/admin-list";
import { Badge } from "@/components/ui/badge";
import {
  CATEGORIAS_ARTIGO,
  CATEGORIA_ARTIGO_BADGE,
  CATEGORIA_ARTIGO_LABEL,
  STATUS_ARTIGO,
  STATUS_ARTIGO_LABEL,
  type CategoriaArtigoValue,
  type StatusArtigoValue,
} from "@/lib/artigos";
import { cn } from "@/lib/cn";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

export type ArtigoListaItem = {
  id: string;
  titulo: string;
  slug: string;
  categoria: CategoriaArtigoValue;
  status: StatusArtigoValue;
  publicadoEm: string | null;
  agendadoPara: string | null;
  atualizadoEm: string;
  visualizacoes: number;
  /** Diagnósticos respondidos no fim do artigo. */
};

const STATUS_VARIANT = {
  RASCUNHO: "neutral",
  PUBLICADO: "success",
  AGENDADO: "warning",
} as const;

const formatoData = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

const formatoDataHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

/** Data de referência da ordenação: publicação → agendamento → última edição. */
function dataReferencia(item: ArtigoListaItem): number {
  return new Date(item.publicadoEm ?? item.agendadoPara ?? item.atualizadoEm).getTime();
}

export function ArtigosLista({ artigos }: { artigos: ArtigoListaItem[] }) {
  const router = useRouter();
  const [ordem, setOrdem] = useState<"recentes" | "antigos">("recentes");

  const ordenados = useMemo(() => {
    const sinal = ordem === "recentes" ? -1 : 1;
    return [...artigos].sort((a, b) => sinal * (dataReferencia(a) - dataReferencia(b)));
  }, [artigos, ordem]);

  if (artigos.length === 0) {
    return (
      <div className="admin-card admin-card--static px-6 py-10 text-center">
        <p className="text-[15px] text-muted">Nenhum artigo ainda.</p>
        <Link
          href="/admin/artigos/novo"
          className="mt-3 inline-block text-[15px] font-medium text-[#2F6AF7] hover:underline"
        >
          Escrever o primeiro artigo
        </Link>
      </div>
    );
  }

  return (
    <AdminList
      items={ordenados}
      keyExtractor={(item) => item.id}
      searchKeys={(item) => [item.titulo]}
      searchPlaceholder="Buscar por título…"
      filters={[
        {
          id: "categoria",
          label: "Categoria",
          options: CATEGORIAS_ARTIGO.map((valor) => ({
            value: valor,
            label: CATEGORIA_ARTIGO_LABEL[valor],
          })),
        },
        {
          id: "status",
          label: "Status",
          options: STATUS_ARTIGO.map((valor) => ({
            value: valor,
            label: STATUS_ARTIGO_LABEL[valor],
          })),
        },
      ]}
      filterMatch={(item, filterId, value) => {
        if (filterId === "categoria") return item.categoria === value;
        if (filterId === "status") return item.status === value;
        return true;
      }}
      rightSlot={
        <select
          value={ordem}
          onChange={(event) => setOrdem(event.target.value as "recentes" | "antigos")}
          aria-label="Ordenação"
          className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#2F6AF7]"
        >
          <option value="recentes">Mais recentes</option>
          <option value="antigos">Mais antigos</option>
        </select>
      }
      onRowClick={(item) => router.push(`/admin/artigos/${item.id}`)}
      minWidth={760}
      columns={[
        {
          header: "Título",
          cell: (item) => (
            <div className="max-w-[28rem]">
              <Link
                href={`/admin/artigos/${item.id}`}
                className="font-medium text-foreground hover:underline"
              >
                {item.titulo}
              </Link>
              <p className="truncate text-sm text-muted">/artigos/{item.slug}</p>
            </div>
          ),
        },
        {
          header: "Categoria",
          cell: (item) => (
            <span
              className={cn(
                "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
                CATEGORIA_ARTIGO_BADGE[item.categoria],
              )}
            >
              {CATEGORIA_ARTIGO_LABEL[item.categoria]}
            </span>
          ),
        },
        {
          header: "Status",
          cell: (item) => (
            <Badge variant={STATUS_VARIANT[item.status]}>
              {STATUS_ARTIGO_LABEL[item.status]}
            </Badge>
          ),
        },
        {
          header: "Publicado em",
          cell: (item) =>
            item.publicadoEm ? (
              formatoData.format(new Date(item.publicadoEm))
            ) : item.agendadoPara ? (
              <span className="text-muted">
                Agendado: {formatoDataHora.format(new Date(item.agendadoPara))}
              </span>
            ) : (
              <span className="text-muted">—</span>
            ),
        },
        {
          header: "Visualizações",
          className: "text-right",
          cell: (item) => (
            <span className="block text-right tabular-nums">
              {item.visualizacoes.toLocaleString("pt-BR")}
            </span>
          ),
        },

      ]}
    />
  );
}
