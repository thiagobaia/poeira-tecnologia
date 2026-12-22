"use client";

import { cn } from "@/lib/cn";
import { selecionarUnidade } from "@/lib/selecionar-unidade-client";
import { resolveTenantHref } from "@/lib/tenant-href";
import { Check, ChevronsUpDown, Flower2, PawPrint, Scissors, Store, type LucideIcon } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
} from "react";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]";

export function focusMenuItem(items: HTMLElement[], index: number) {
  const target = items[index];
  if (!target) return;
  target.focus();
}

export function getMenuItems(menu: HTMLElement | null): HTMLElement[] {
  if (!menu) return [];
  return Array.from(
    menu.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'),
  );
}

export type UnidadeItem = {
  id: string;
  nome: string;
  nicho: string;
  subdominio: string | null;
  principal: boolean;
  cidade: string | null;
};

const NICHO_LABELS: Record<string, string> = {
  BARBEARIA: "Barbearia",
  ACADEMIA: "Academia",
  PETSHOP: "Pet shop",
  ESTETICA: "Estética",
};

/** Cor de destaque de cada tipo de negócio (a mesma do painel dele). */
const COR_NICHO: Record<string, string> = {
  BARBEARIA: "#1f5673",
  PETSHOP: "#b45309",
  ESTETICA: "#9e3f5c",
};

const ICONE_NICHO: Record<string, LucideIcon> = {
  BARBEARIA: Scissors,
  PETSHOP: PawPrint,
  ESTETICA: Flower2,
};

export function MarcaNegocio({ nicho, pequena = false }: { nicho?: string | null; pequena?: boolean }) {
  const Icone = (nicho && ICONE_NICHO[nicho]) || Store;
  return (
    <span
      className={cn("grid shrink-0 place-items-center text-white", pequena ? "size-8 rounded-full" : "size-10 rounded-[13px]")}
      style={{ background: (nicho && COR_NICHO[nicho]) || "var(--accent)" }}
      aria-hidden
    >
      <Icone className={pequena ? "size-4" : "size-5"} strokeWidth={1.75} />
    </span>
  );
}

/**
 * Troca de negócio. `topo` = pílula no cabeçalho do celular; `menu` = o
 * próprio negócio, no alto do menu lateral (recolhido, só a inicial).
 */
export function UnidadeSeletor({
  unidades,
  unidadeAtiva,
  basePath,
  tenantSlug,
  variante = "topo",
  recolhido = false,
}: {
  unidades: UnidadeItem[];
  unidadeAtiva: UnidadeItem | null;
  basePath: string;
  tenantSlug: string;
  variante?: "topo" | "menu";
  recolhido?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  function closeMenu(returnFocus = false) {
    setOpen(false);
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }

  useEffect(() => {
    if (!open) return;
    const handler = (e: globalThis.MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        closeMenu();
      }
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const items = getMenuItems(menuRef.current);
    const selectedIndex = items.findIndex(
      (item) => item.getAttribute("aria-current") === "true",
    );
    focusMenuItem(items, selectedIndex >= 0 ? selectedIndex : 0);
  }, [open]);

  async function handleUnidadeClick(
    event: MouseEvent<HTMLElement>,
    unidade: UnidadeItem,
  ) {
    if (unidade.id === unidadeAtiva?.id) {
      closeMenu();
      return;
    }

    event.preventDefault();
    setLoadingId(unidade.id);
    // Outro endereço: o servidor troca de unidade sem pedir senha de novo.
    if (unidade.subdominio && unidade.subdominio !== tenantSlug) {
      window.location.assign(
        resolveTenantHref(basePath, `/trocar?unidade=${encodeURIComponent(unidade.id)}`),
      );
      return;
    }
    const ok = await selecionarUnidade(unidade.id);
    if (ok) {
      window.location.reload();
    } else {
      setLoadingId(null);
    }
  }

  function handleMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = getMenuItems(menuRef.current);
    if (items.length === 0) return;

    const currentIndex = items.indexOf(document.activeElement as HTMLElement);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusMenuItem(items, currentIndex < 0 ? 0 : (currentIndex + 1) % items.length);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      focusMenuItem(
        items,
        currentIndex < 0
          ? items.length - 1
          : (currentIndex - 1 + items.length) % items.length,
      );
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      focusMenuItem(items, 0);
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      focusMenuItem(items, items.length - 1);
    }
  }

  const noMenu = variante === "menu";

  return (
    <div ref={ref} data-seletor-negocio className="relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
        aria-label={`${unidadeAtiva?.nome ?? "Selecionar negócio"}. Trocar de negócio`}
        data-dica={open ? undefined : unidadeAtiva?.nome}
        className={cn(
          "flex max-w-full items-center text-left text-sm text-foreground",
          noMenu
            ? "w-full gap-3 rounded-2xl p-1.5 pr-2 transition-colors hover:bg-foreground/[0.06]"
            : "topo-pilula h-11 gap-2 pl-1.5 pr-3.5",
          noMenu && recolhido && "justify-center pr-1.5",
          FOCUS_RING,
        )}
      >
        {unidadeAtiva ? <MarcaNegocio nicho={unidadeAtiva.nicho} pequena={!noMenu} /> : null}
        {recolhido ? null : (
          <span className="min-w-0 flex-1">
            <span className={cn("block font-semibold leading-tight", noMenu ? "line-clamp-2 text-balance" : "truncate")}>
              {unidadeAtiva?.nome ?? "Selecionar negócio"}
            </span>
            {noMenu && unidadeAtiva ? (
              <span className="mt-0.5 block text-xs text-muted">{NICHO_LABELS[unidadeAtiva.nicho] ?? unidadeAtiva.nicho}</span>
            ) : null}
          </span>
        )}
        {recolhido ? null : <ChevronsUpDown className="size-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />}
      </button>

      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Trocar de negócio"
          onKeyDown={handleMenuKeyDown}
          className="absolute left-0 top-[calc(100%+6px)] z-[100] max-h-[60vh] w-[290px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-[22px] border border-border bg-surface p-1.5 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.22)]"
        >
          {unidades.map((unidade) => {
            const isAtiva = unidade.id === unidadeAtiva?.id;
            return (
              <button
                key={unidade.id}
                type="button"
                role="menuitem"
                aria-current={isAtiva ? "true" : undefined}
                disabled={loadingId !== null}
                onClick={(e) => handleUnidadeClick(e, unidade)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl p-1.5 pr-4 text-left text-sm text-foreground transition-colors hover:bg-foreground/[0.05]",
                  loadingId === unidade.id && "opacity-60",
                  FOCUS_RING,
                )}
              >
                <MarcaNegocio nicho={unidade.nicho} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{unidade.nome}</span>
                  <span className="block truncate text-xs text-muted">
                    {[NICHO_LABELS[unidade.nicho] ?? unidade.nicho, unidade.cidade].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {isAtiva ? <Check className="size-4 shrink-0" aria-hidden /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
