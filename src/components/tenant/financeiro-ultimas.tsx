import type { MovimentoFinanceiroItem } from "@/actions/tenant/financeiro";
import { Cartao } from "@/components/tenant/inicio/cartao";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import { ArrowDownLeft, ArrowUpRight, History } from "lucide-react";

/** As últimas entradas e saídas; a seta leva pra lista inteira. */
export function FinanceiroUltimas({ movimentos, href, className }: { movimentos: MovimentoFinanceiroItem[]; href: string; className?: string }) {
  return (
    <Cartao icone={History} titulo="Últimas movimentações" href={href} hrefRotulo="Ver todas as movimentações" className={className}>
      {movimentos.length === 0 ? <p className="cartao-apoio my-auto py-10 text-center text-[15px]">Nada no período.</p> : null}
      <ul className="mt-4 flex flex-1 flex-col justify-between gap-1">
        {movimentos.slice(0, 5).map((m) => {
          const entrou = m.tipo === "RECEITA";
          const [titulo, pessoa] = m.descricao.split(" — ");
          const apoio = pessoa ?? m.profissionalNome ?? m.categoria;
          const Seta = entrou ? ArrowDownLeft : ArrowUpRight;
          return (
            <li key={m.id} className="flex items-center gap-3 py-1.5">
              <span className="cartao-icone grid size-10 shrink-0 place-items-center rounded-full" aria-hidden>
                <Seta className="size-[18px]" strokeWidth={1.6} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{titulo}</span>
                <span className="cartao-apoio block truncate text-sm">
                  {m.dataInput.slice(8)}/{m.dataInput.slice(5, 7)}
                  {apoio ? `, ${apoio}` : ""}
                </span>
              </span>
              <span className={cn("shrink-0 text-[15px] tabular-nums", !entrou && "cartao-apoio")}>
                {entrou ? "" : "− "}
                {formatarMoeda(Number(m.valor))}
              </span>
            </li>
          );
        })}
      </ul>
    </Cartao>
  );
}
