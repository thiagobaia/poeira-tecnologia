import { Cartao } from "@/components/tenant/inicio/cartao";
import { formatarMoeda } from "@/lib/format";
import { ReceiptText } from "lucide-react";

/** Pra onde foi o dinheiro: da maior despesa pra menor. */
export function FinanceiroChartDespesas({ dados }: { dados: Array<{ grupo: string; valor: number }> }) {
  if (dados.length === 0) return null;
  const total = dados.reduce((soma, d) => soma + d.valor, 0);
  const ordenados = [...dados].sort((a, b) => b.valor - a.valor);
  const maior = ordenados[0].valor || 1;
  return (
    <Cartao icone={ReceiptText} titulo="Pra onde foi">
      <ul className="mt-6 grid gap-4">
        {ordenados.map((d) => (
          <li key={d.grupo}>
            <p className="flex items-baseline justify-between gap-3 text-[15px]">
              <span className="min-w-0 truncate">{d.grupo}</span>
              <span className="shrink-0 tabular-nums">
                {formatarMoeda(d.valor)}
                <span className="cartao-apoio ml-2 text-[13px]">{total > 0 ? Math.round((d.valor / total) * 100) : 0}%</span>
              </span>
            </p>
            <span className="mt-2 block h-2.5 overflow-hidden rounded-full bg-[var(--trilho)]" aria-hidden>
              <span className="barra-estica block h-full rounded-full bg-[var(--pop)]" style={{ width: `${Math.max(3, (d.valor / maior) * 100)}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}
