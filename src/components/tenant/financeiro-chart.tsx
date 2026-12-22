import { Cartao } from "@/components/tenant/inicio/cartao";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import { ChartNoAxesColumn } from "lucide-react";

const reais = (v: number) => formatarMoeda(Math.round(v)).replace(/,00$/, "");
/** "R$ 14,2 mil": cabe em cima da coluna. */
const curto = (v: number) =>
  v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : String(Math.round(v));

/** Seis meses lado a lado: o que entrou e, do lado, o que saiu. */
export function FinanceiroChart({
  dados,
  className,
}: {
  dados: Array<{ mes: string; receita: number; despesa: number }>;
  className?: string;
}) {
  const maior = Math.max(1, ...dados.flatMap((d) => [d.receita, d.despesa]));
  const temDespesa = dados.some((d) => d.despesa > 0);
  return (
    <Cartao icone={ChartNoAxesColumn} titulo="Últimos 6 meses" className={className}>
      <ul className="mt-6 flex flex-1 items-end gap-2 sm:gap-4">
        {dados.map((d, i) => {
          const foco = i === dados.length - 1;
          return (
            <li
              key={d.mes}
              className="flex min-w-0 flex-1 flex-col items-center gap-3"
              title={`${d.mes}: entrou ${reais(d.receita)}, saiu ${reais(d.despesa)}`}
            >
              <span className="sr-only">
                entrou {reais(d.receita)}, saiu {reais(d.despesa)}
              </span>
              <span className={cn("whitespace-nowrap text-[13px] tabular-nums", foco ? "font-medium" : "cartao-apoio")} aria-hidden>
                {curto(d.receita)}
              </span>
              <span className="flex h-[200px] w-full items-end justify-center gap-1.5" aria-hidden>
                <Coluna parte={d.receita / maior} className={foco ? "bg-[var(--accent)]" : "bg-[var(--dado)]"} />
                {temDespesa ? <Coluna parte={d.despesa / maior} className="bg-[var(--pop)]" /> : null}
              </span>
              <span className={cn("text-[13px]", foco ? "font-medium" : "cartao-apoio")}>{d.mes.split("/")[0]}</span>
            </li>
          );
        })}
      </ul>
      <p className="cartao-apoio mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[13px]">
        <span className="flex items-center gap-2">
          <span className="h-3 w-5 rounded-full bg-[var(--accent)]" aria-hidden /> Entrou
        </span>
        {temDespesa ? (
          <span className="flex items-center gap-2">
            <span className="h-3 w-5 rounded-full bg-[var(--pop)]" aria-hidden /> Saiu
          </span>
        ) : null}
      </p>
    </Cartao>
  );
}

function Coluna({ parte, className }: { parte: number; className: string }) {
  return (
    <span className="relative h-full w-full max-w-7 overflow-hidden rounded-full bg-[var(--trilho)]">
      {parte > 0 ? (
        <span className={cn("barra-sobe absolute inset-x-0 bottom-0 rounded-full", className)} style={{ height: `${Math.max(12, parte * 100)}%` }} />
      ) : null}
    </span>
  );
}
