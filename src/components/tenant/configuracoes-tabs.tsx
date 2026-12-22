"use client";

import type { CSSProperties, KeyboardEvent, ReactNode, SVGProps } from "react";

import type { ConfiguracaoAba } from "@/lib/configuracoes-grupos";

export type { ConfiguracaoAba };

export function configuracoesTabId(aba: ConfiguracaoAba) {
  return `configuracoes-tab-${aba}`;
}

export function configuracoesPanelId(aba: ConfiguracaoAba) {
  return `configuracoes-panel-${aba}`;
}

export const CONFIGURACOES_FIELD_GROUP_STYLE = {
  "--color-background-secondary-hover":
    "color-mix(in srgb, var(--color-text-primary) 4%, var(--color-background-secondary))",
  "--border-radius-lg": "var(--radius-card)",
} as CSSProperties;

const CONFIGURACOES_TABS = [
  { id: "atendo" as const, label: "Quando eu atendo", icon: IconClock },
  { id: "vendo" as const, label: "O que eu vendo", icon: IconBuildingStore },
  { id: "custa" as const, label: "Quanto custa manter", icon: IconCreditCard },
  { id: "acha" as const, label: "Como o cliente me acha", icon: IconBrandWhatsapp },
  { id: "conta" as const, label: "Minha conta", icon: IconUser },
];

function IconBuildingStore(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M3 21h18" />
      <path d="M5 21v-14l8-4v18" />
      <path d="M19 21v-10l-6-4" />
      <path d="M9 9v0" />
      <path d="M9 12v0" />
      <path d="M9 15v0" />
      <path d="M9 18v0" />
    </svg>
  );
}

function IconClock(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" />
      <path d="M12 7v5l3 3" />
    </svg>
  );
}

function IconBrandWhatsapp(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M3 21l1.65 -3.8a9 9 0 1 1 3.4 2.9l-5.05 .9" />
      <path d="M9 10a.5 .5 0 0 0 1 0v-1a.5 .5 0 0 0 -1 0v1a5 5 0 0 0 5 5h1a.5 .5 0 0 0 0 -1h-1a.5 .5 0 0 0 0 1" />
    </svg>
  );
}

function IconCreditCard(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M3 5m0 3a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z" />
      <path d="M3 10h18" />
      <path d="M7 15h.01" />
      <path d="M11 15h2" />
    </svg>
  );
}

function IconUser(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0" />
      <path d="M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2" />
    </svg>
  );
}

export type FieldGroupAccordionProps = {
  id: string;
  title: string;
  badge?: ReactNode;
  headerAction?: ReactNode;
  children: ReactNode;
  isFirst?: boolean;
  isLast?: boolean;
  isOpen?: boolean;
  onToggle?: () => void;
};

/** Um assunto, um cartão: título e o ajuste logo embaixo, sempre à mostra. */
export function FieldGroupAccordion({ id, title, badge, headerAction, children }: FieldGroupAccordionProps) {
  const headerId = `configuracoes-field-group-header-${id}`;
  return (
    <section aria-labelledby={headerId} className="cartao p-5 sm:p-7">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 id={headerId} className="flex min-w-0 flex-wrap items-center gap-2.5 text-xl font-medium tracking-[-0.03em]">
          {title}
          {badge}
        </h2>
        {headerAction}
      </header>
      {children}
    </section>
  );
}

type FieldGroupListProps = {
  children: ReactNode;
  openId?: string | null;
  onToggle?: (id: string) => void;
};

export function FieldGroupList({ children }: FieldGroupListProps) {
  return <div className="config-lista grid gap-4">{children}</div>;
}

type ConfiguracoesTabsProps = {
  abaAtiva: ConfiguracaoAba;
  onChange: (aba: ConfiguracaoAba) => void;
};

export function ConfiguracoesTabs({ abaAtiva, onChange }: ConfiguracoesTabsProps) {
  const tabs = CONFIGURACOES_TABS;
  function focusTab(aba: ConfiguracaoAba) {
    document.getElementById(configuracoesTabId(aba))?.focus();
  }

  function selectTab(index: number) {
    const aba = tabs[index];
    if (!aba) return;
    onChange(aba.id);
    requestAnimationFrame(() => focusTab(aba.id));
  }

  function handleTabListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentIndex = tabs.findIndex((tab) => tab.id === abaAtiva);
    if (currentIndex < 0) return;

    const lastIndex = tabs.length - 1;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        selectTab(currentIndex === lastIndex ? 0 : currentIndex + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        selectTab(currentIndex === 0 ? lastIndex : currentIndex - 1);
        break;
      case "Home":
        event.preventDefault();
        selectTab(0);
        break;
      case "End":
        event.preventDefault();
        selectTab(lastIndex);
        break;
      default:
        break;
    }
  }

  return (
    <div
      role="tablist"
      aria-label="Abas de configurações"
      className="config-menu cartao flex gap-1 overflow-x-auto p-2 [scrollbar-width:none] lg:flex-col"
      onKeyDown={handleTabListKeyDown}
    >
      {tabs.map((aba) => {
        const Icon = aba.icon;
        const selected = abaAtiva === aba.id;

        return (
          <button
            type="button"
            key={aba.id}
            className="config-item"
            id={configuracoesTabId(aba.id)}
            role="tab"
            aria-selected={selected}
            aria-controls={configuracoesPanelId(aba.id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(aba.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onChange(aba.id);
              }
            }}
          >
            <Icon className="size-[18px] shrink-0" strokeWidth={1.7} aria-hidden />
            {aba.label}
          </button>
        );
      })}
    </div>
  );
}
