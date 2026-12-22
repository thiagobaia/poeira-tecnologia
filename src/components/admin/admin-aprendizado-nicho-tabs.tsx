import { cn } from "@/lib/cn";
import {
  APRENDIZADO_NICHO_TABS,
  hrefAdminAprendizado,
  isAprendizadoNichoAberto,
  type LearningPainelValue,
} from "@/lib/learning-paineis";
import type { NichoValue } from "@/lib/nicho";
import Link from "next/link";

type AdminAprendizadoNichoTabsProps = {
  nichoAtivo: NichoValue;
  painel: LearningPainelValue | null;
};

export function AdminAprendizadoNichoTabs({
  nichoAtivo,
  painel,
}: AdminAprendizadoNichoTabsProps) {
  return (
    <nav
      className="mb-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1 admin-pilula"
      aria-label="Nicho do conteúdo"
    >
      {APRENDIZADO_NICHO_TABS.filter((t) => t.value !== "ACADEMIA").map((tab) => {
        const href = hrefAdminAprendizado({
          nicho: tab.value,
          painel: isAprendizadoNichoAberto(tab.value) ? painel : null,
        });
        const ativo = nichoAtivo === tab.value;
        return (
          <Link
            key={tab.value}
            href={href}
            className={cn(
              "flex h-9 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors",
              ativo
                ? "bg-foreground text-background"
                : "text-muted hover:text-foreground",

            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
