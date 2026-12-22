import type { EsteticaInsightsData } from "@/lib/estetica-insights";
import { resolveTenantHref } from "@/lib/tenant-href";
import { AlertTriangle, Lightbulb, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type EsteticaInsightsPanelProps = {
  basePath: string;
  data: EsteticaInsightsData;
};

function iconeDoTipo(tipo: "positivo" | "alerta" | "sugestao"): ReactNode {
  if (tipo === "alerta") return <AlertTriangle className="h-4 w-4" />;
  if (tipo === "sugestao") return <Lightbulb className="h-4 w-4" />;
  return <TrendingUp className="h-4 w-4" />;
}

function tomDoTipo(tipo: "positivo" | "alerta" | "sugestao"): string {
  if (tipo === "alerta") return "text-error";
  if (tipo === "sugestao") return "text-[var(--accent)]";
  return "text-[#22C55E]";
}

export function EsteticaInsightsPanel({
  basePath,
  data,
}: EsteticaInsightsPanelProps) {
  if (data.insights.length === 0) return null;

  return (
    <section
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      aria-label="Dicas e alertas"
    >
      {data.insights.map((insight) => (
        <Link
          key={insight.titulo}
          href={resolveTenantHref(basePath, insight.dados?.href ?? "/painel")}
          className="flex gap-3 rounded-xl border border-concreto/10 bg-concreto/[0.02] p-4 transition-colors hover:border-concreto/15 hover:bg-concreto/[0.04]"
          title={insight.acaoSugerida}
        >
          <span className={`mt-0.5 shrink-0 ${tomDoTipo(insight.tipoVisual)}`} aria-hidden>
            {iconeDoTipo(insight.tipoVisual)}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-medium text-concreto">
              {insight.titulo}
            </span>
            <span className="mt-1 block text-sm leading-relaxed text-aco">
              {insight.explicacao}
            </span>
          </span>
        </Link>
      ))}
    </section>
  );
}
