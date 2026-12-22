import { cn } from "@/lib/cn";
import Link from "next/link";

type Opcao = { valor: string; label: string };

export function DashboardPeriodoTabs({
  basePath,
  param,
  atual,
  opcoes,
}: {
  basePath: string;
  param: string;
  atual: string;
  opcoes: Opcao[];
}) {
  return (
    <nav className="flex flex-wrap gap-2">
      {opcoes.map((opt) => {
        const ativo = atual === opt.valor;
        return (
          <Link
            key={opt.valor}
            href={`${basePath}?${param}=${opt.valor}`}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-medium transition",
              ativo
                ? "bg-[#1F5C3F] text-white"
                : "bg-foreground/[0.04] text-foreground hover:bg-foreground/[0.08]",
            )}
          >
            {opt.label}
          </Link>
        );
      })}
    </nav>
  );
}
