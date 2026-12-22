"use client";

/**
 * Lista administrativa reutilizável — busca + filtros + paginação + ações.
 * Client-side (útil quando os dados já vêm do server como um array).
 *
 * Uso:
 * <AdminList
 *   items={dados}
 *   searchKeys={(item) => [item.nome, item.email]}
 *   filters={[{ id: "status", label: "Status", options: [...] }]}
 *   columns={[{ header: "Nome", cell: (item) => item.nome }, ...]}
 *   actions={(item) => [{ label: "Editar", onClick: () => ... }]}
 * />
 */
import { AdminCard } from "@/components/admin/admin-page-shell";
import {
  PremiumPagination,
  usePremiumPagination,
} from "@/components/ui/premium-pagination";
import { cn } from "@/lib/cn";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

export type AdminListFilter = {
  id: string;
  label: string;
  options: { value: string; label: string }[];
};

export type AdminListColumn<T> = {
  header: string;
  cell: (item: T) => ReactNode;
  className?: string;
};

export type AdminListAction<T> = {
  label: string;
  onClick?: (item: T) => void;
  href?: string | ((item: T) => string);
  variant?: "default" | "danger" | "primary";
  disabled?: (item: T) => boolean;
};

type AdminListProps<T> = {
  items: T[];
  searchKeys?: (item: T) => Array<string | null | undefined>;
  searchPlaceholder?: string;
  filters?: AdminListFilter[];
  filterMatch?: (item: T, filterId: string, value: string) => boolean;
  columns: AdminListColumn<T>[];
  actions?: (item: T) => AdminListAction<T>[];
  keyExtractor: (item: T) => string;
  emptyState?: ReactNode;
  pageSize?: number;
  minWidth?: number;
  rightSlot?: ReactNode;
  onRowClick?: (item: T) => void;
};

export function AdminList<T>({
  items,
  searchKeys,
  searchPlaceholder = "Buscar…",
  filters,
  filterMatch,
  columns,
  actions,
  keyExtractor,
  emptyState,
  pageSize = 20,
  minWidth = 720,
  rightSlot,
  onRowClick,
}: AdminListProps<T>) {
  const [busca, setBusca] = useState("");
  const [filtroValores, setFiltroValores] = useState<Record<string, string>>(
    {},
  );

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return items.filter((item) => {
      if (termo && searchKeys) {
        const campos = searchKeys(item)
          .map((c) => (c ?? "").toString().toLowerCase())
          .join(" ");
        if (!campos.includes(termo)) return false;
      }
      if (filters && filterMatch) {
        for (const f of filters) {
          const valor = filtroValores[f.id];
          if (!valor || valor === "todos") continue;
          if (!filterMatch(item, f.id, valor)) return false;
        }
      }
      return true;
    });
  }, [busca, filtroValores, items, searchKeys, filters, filterMatch]);

  const pagination = usePremiumPagination(filtrados, pageSize);
  const temFiltroAtivo =
    busca.length > 0 ||
    Object.values(filtroValores).some((v) => v && v !== "todos");

  const acoesDe = (item: T) =>
    actions ? (
      <div className="inline-flex justify-end gap-1.5 whitespace-nowrap">
        {actions(item).map((act, i) => {
          const disabled = act.disabled?.(item) ?? false;
          const cls = cn(
            "rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors",
            act.variant === "danger" &&
              "border-transparent text-red-600 hover:bg-red-500/10",
            act.variant === "primary" &&
              "border-transparent bg-[#1F5C3F] text-white hover:bg-[#2456d1]",
            (!act.variant || act.variant === "default") &&
              "border-border text-foreground hover:bg-foreground/5",
            disabled && "cursor-not-allowed opacity-50",
          );
          if (act.href) {
            const href =
              typeof act.href === "function"
                ? act.href(item)
                : act.href;
            return (
              <Link
                key={i}
                href={href}
                className={cls}
                onClick={(e) => e.stopPropagation()}
              >
                {act.label}
              </Link>
            );
          }
          return (
            <button
              key={i}
              type="button"
              onClick={() => !disabled && act.onClick?.(item)}
              className={cls}
              disabled={disabled}
            >
              {act.label}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {searchKeys ? (
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={searchPlaceholder}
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
        ) : null}
        {filters?.map((f) => (
          <select
            key={f.id}
            value={filtroValores[f.id] ?? "todos"}
            onChange={(e) =>
              setFiltroValores((prev) => ({ ...prev, [f.id]: e.target.value }))
            }
            aria-label={f.label}
            className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
          >
            <option value="todos">{f.label}: todos</option>
            {f.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {f.label}: {opt.label}
              </option>
            ))}
          </select>
        ))}
        {temFiltroAtivo ? (
          <button
            type="button"
            onClick={() => {
              setBusca("");
              setFiltroValores({});
            }}
            className="text-sm text-muted hover:text-foreground"
          >
            Limpar filtros
          </button>
        ) : null}
        {rightSlot ? <div className="ml-auto">{rightSlot}</div> : null}
      </div>

      <AdminCard static className="overflow-hidden p-0">
        {filtrados.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-muted">
            {emptyState ??
              (temFiltroAtivo
                ? "Nenhum resultado com esses filtros."
                : "Nada por aqui ainda.")}
          </div>
        ) : (
          <>
          <ul className="sm:hidden">
            {pagination.paginatedItems.map((item) => (
              <li
                key={keyExtractor(item)}
                className={cn("space-y-2.5 border-b border-border/70 px-4 py-4 last:border-b-0", onRowClick && "cursor-pointer")}
                onClick={onRowClick ? () => onRowClick(item) : undefined}
              >
                <div className="min-w-0">{columns[0]?.cell(item)}</div>
                {columns.length > 1 ? (
                  <dl className="grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-2 text-sm">
                    {columns.slice(1).map((col) => (
                      <div key={col.header} className="contents">
                        <dt className="pt-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">{col.header}</dt>
                        <dd className="min-w-0">{col.cell(item)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {actions ? (
                  <div onClick={(e) => e.stopPropagation()} className="pt-1 [&>div]:flex [&>div]:flex-wrap [&>div]:justify-start">
                    {acoesDe(item)}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table
              className="w-full text-left text-[15px]"
              style={{ minWidth: `${minWidth}px` }}
            >
              <thead>
                <tr className="border-b border-border bg-foreground/[0.025] text-xs uppercase tracking-[0.06em] text-muted">
                  {columns.map((col) => (
                    <th
                      key={col.header}
                      className={cn("px-4 py-2.5 font-semibold", col.className)}
                    >
                      {col.header}
                    </th>
                  ))}
                  {actions ? (
                    <th className="px-4 py-2.5 text-right font-semibold"><span className="sr-only">Ações</span></th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {pagination.paginatedItems.map((item) => (
                  <tr
                    key={keyExtractor(item)}
                    className={cn(
                      "border-b border-border/70 last:border-b-0",
                      onRowClick && "cursor-pointer transition hover:bg-foreground/[0.03]",
                    )}
                    onClick={
                      onRowClick ? () => onRowClick(item) : undefined
                    }
                  >
                    {columns.map((col, i) => (
                      <td
                        key={i}
                        className={cn("px-4 py-3.5 align-middle", col.className)}
                      >
                        {col.cell(item)}
                      </td>
                    ))}
                    {actions ? (
                      <td
                        className="px-4 py-3.5 align-middle text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {acoesDe(item)}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        {filtrados.length > pageSize ? (
          <div className="border-t border-border p-4">
            <PremiumPagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              onPrevious={pagination.goToPrevious}
              onNext={pagination.goToNext}
            />
          </div>
        ) : null}
      </AdminCard>
    </div>
  );
}
