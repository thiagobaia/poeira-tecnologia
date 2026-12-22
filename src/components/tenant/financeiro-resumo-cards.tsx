import { Cartao } from "@/components/tenant/inicio/cartao";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import { Coins } from "lucide-react";

/** Serviço, produto e plano: uma barra só, dividida pelo que cada um trouxe. */
export function FinanceiroOrigem({
  servicos,
  produtos,
  planos,
  className,
}: {
  servicos: number;
  produtos: number;
  planos: number;
  className?: string;
}) {
  const total = servicos + produtos + planos;
  const partes = [
    { nome: "Serviços", valor: servicos, cor: "bg-[var(--accent)]" },
    { nome: "Produtos", valor: produtos, cor: "bg-[var(--pop)]" },
    { nome: "Planos", valor: planos, cor: "bg-[var(--dado)]" },
  ];
  return (
    <Cartao icone={Coins} titulo="De onde veio" className={className}>
      <span className="mt-7 flex h-10 gap-1 overflow-hidden rounded-full bg-[var(--trilho)]" aria-hidden>
        {partes.map((p) => (p.valor > 0 ? <span key={p.nome} className={p.cor} style={{ flexGrow: p.valor }} /> : null))}
      </span>
      <ul className="my-auto grid gap-6 py-6">
        {partes.map((p) => (
          <li key={p.nome} className="flex items-center gap-3 text-[15px]">
            <span className={cn("size-3 shrink-0 rounded-full", p.cor)} aria-hidden />
            <span className="flex-1">{p.nome}</span>
            <span className="tabular-nums">{formatarMoeda(p.valor)}</span>
            <span className="cartao-apoio w-10 text-right text-[13px] tabular-nums">{total > 0 ? Math.round((p.valor / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}
