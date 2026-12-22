"use client";

import { alternarTemaPanel } from "@/actions/tenant/conta";
import {
  proximoTemaPanel,
  TEMA_PANEL_LABELS,
  type TemaPanel,
} from "@/lib/panel-theme";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition, type SVGProps } from "react";

type PanelThemeToggleProps = {
  tenantSlug: string;
  temaPanel: TemaPanel;
};

function IconSun(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function IconMoon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M12 3a7 7 0 1 0 9 9a9 9 0 1 1-9-9" />
    </svg>
  );
}

function IconDiamond(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M6 3h12l4 7l-10 13l-10-13z" />
    </svg>
  );
}

const ICONES: Record<TemaPanel, typeof IconSun> = {
  claro: IconSun,
  escuro: IconMoon,
  executivo: IconDiamond,
};

const ORDEM: TemaPanel[] = ["claro", "escuro", "executivo"];

function applyTemaPanel(tema: TemaPanel) {
  document.documentElement.dataset.theme = tema;
  document.querySelector(".tenant-layout-root")?.setAttribute("data-theme", tema);
}

/** O tema novo se abre num círculo a partir do botão clicado. */
function trocarComEfeito(tema: TemaPanel, botao: HTMLElement) {
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || calmo) return applyTemaPanel(tema);

  const caixa = botao.getBoundingClientRect();
  const x = caixa.left + caixa.width / 2;
  const y = caixa.top + caixa.height / 2;
  const raio = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const html = document.documentElement;
  html.dataset.trocandoTema = "";
  const troca = document.startViewTransition(() => applyTemaPanel(tema));
  troca.ready
    .then(() => {
      html.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        { duration: 560, easing: "cubic-bezier(0.77, 0, 0.175, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
  void troca.finished.finally(() => delete html.dataset.trocandoTema).catch(() => {});
}

export function PanelThemeToggle({
  tenantSlug,
  temaPanel,
}: PanelThemeToggleProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimisticTema, setOptimisticTema] = useOptimistic(temaPanel);

  const Icon = ICONES[optimisticTema];
  const label = TEMA_PANEL_LABELS[optimisticTema];

  function trocar(nextTema: TemaPanel, botao: HTMLElement) {
    if (nextTema === optimisticTema) return;
    trocarComEfeito(nextTema, botao);

    startTransition(async () => {
      setOptimisticTema(nextTema);

      const result = await alternarTemaPanel(tenantSlug, nextTema);

      if (!result.success) {
        applyTemaPanel(temaPanel);
        router.refresh();
      }
    });
  }

  return (
    <>
    <div role="group" aria-label="Tema do painel" className="tema-pilula topo-pilula absolute left-1/2 top-1/2 flex h-11 -translate-x-1/2 -translate-y-1/2 items-center max-lg:hidden">
      {ORDEM.map((tema) => {
        const Icone = ICONES[tema];
        return (
          <button
            key={tema}
            type="button"
            data-tema={tema}
            onClick={(e) => trocar(tema, e.currentTarget)}
            disabled={isPending}
            aria-pressed={tema === optimisticTema}
            aria-label={`Tema ${TEMA_PANEL_LABELS[tema]}`}
            title={TEMA_PANEL_LABELS[tema]}
            className="grid size-9 cursor-pointer place-items-center rounded-full"
          >
            <Icone style={{ width: 17, height: 17 }} />
          </button>
        );
      })}
    </div>
    <button
      type="button"
      onClick={(e) => trocar(proximoTemaPanel(optimisticTema), e.currentTarget)}
      disabled={isPending}
      title={`Tema: ${label}`}
      aria-label={`Tema: ${label}. Clique para alternar.`}
      className="topo-pilula inline-flex size-11 lg:hidden cursor-pointer items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-luz-servico/40 disabled:opacity-60"
      style={{ color: "var(--color-text-secondary)" }}
      onMouseEnter={(event) => {
        event.currentTarget.style.color = "var(--color-text-primary)";
      }}
      onMouseLeave={(event) => {
        event.currentTarget.style.color = "var(--color-text-secondary)";
      }}
    >
      <Icon style={{ width: 20, height: 20 }} />
    </button>
    </>
  );
}
