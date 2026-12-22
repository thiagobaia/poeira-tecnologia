"use client";

import type { MovimentoFinanceiroItem } from "@/actions/tenant/financeiro";
import { BarrasDoPeriodo, montarDias } from "@/components/tenant/barras-do-periodo";
import { ContasFixasFolha } from "@/components/tenant/contas-fixas-editor";
import { toDateKeyBR } from "@/lib/agenda-date";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** O dia a dia do período: do primeiro dia até hoje (ou até o último com movimento). */
function diasDoPeriodo(movimentos: MovimentoFinanceiroItem[], hoje: string, mesAtual: boolean) {
  const entrou: Record<string, number> = {};
  const saiu: Record<string, number> = {};
  for (const m of movimentos) {
    const lado = m.tipo === "RECEITA" ? entrou : saiu;
    lado[m.dataInput] = (lado[m.dataInput] ?? 0) + Number(m.valor);
  }
  const chaves = movimentos.map((m) => m.dataInput).sort();
  const primeiro = chaves[0] ?? hoje;
  const ultimo = chaves.at(-1) ?? hoje;
  const mesmoMes = primeiro.slice(0, 7) === ultimo.slice(0, 7);
  const de = mesAtual ? `${hoje.slice(0, 7)}-01` : mesmoMes ? `${primeiro.slice(0, 7)}-01` : primeiro;
  return montarDias(de, mesAtual && ultimo < hoje ? hoje : ultimo, entrou, saiu);
}

/**
 * A abertura do Financeiro: "Sobrou no mês" = receita − comissões − contas
 * fixas − despesas, o dia a dia em barras e a conta que leva até o número.
 */
export function FinanceiroSobrou({
  tenantSlug,
  rotuloPeriodo,
  mesAtual,
  receita,
  comissoes,
  despesas,
  contasFixasAtivas,
  comparacao,
  atendimentos,
  ticketMedio,
  movimentos = [],
  className,
  onAtualizar,
}: {
  tenantSlug: string;
  rotuloPeriodo: string;
  mesAtual: boolean;
  receita: number;
  comissoes: number;
  /** Todas as despesas do período (contas fixas e comissões incluídas). */
  despesas: number;
  contasFixasAtivas: number;
  /** "9% acima de novembro até dia 21". */
  comparacao?: string;
  atendimentos?: number;
  ticketMedio?: number;
  movimentos?: MovimentoFinanceiroItem[];
  className?: string;
  onAtualizar?: () => void;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const hoje = toDateKeyBR(new Date());
  const sobrou = receita - despesas;
  const numeros: [string, string][] = [
    ["Entrou", formatarMoeda(receita)],
    ["Comissões", `${comissoes > 0 ? "− " : ""}${formatarMoeda(comissoes)}`],
    ["Contas e despesas", `${despesas > comissoes ? "− " : ""}${formatarMoeda(Math.max(0, despesas - comissoes))}`],
    ...(atendimentos !== undefined ? ([["Atendimentos", atendimentos.toLocaleString("pt-BR")]] as [string, string][]) : []),
    ...(ticketMedio !== undefined ? ([["Por atendimento", formatarMoeda(ticketMedio)]] as [string, string][]) : []),
  ];
  return (
    <section data-tom="noite" data-sobrou className={cn("cartao p-5 [--barra-saida:color-mix(in_srgb,var(--dado)_45%,transparent)] [--barra:var(--dado)] sm:p-8", className)}>
      <h2 className="cartao-apoio text-center text-[15px]">{mesAtual ? "Sobrou no mês" : `Sobrou em ${rotuloPeriodo}`}</h2>
      <p className={cn("mt-2 whitespace-nowrap text-center text-[clamp(2.75rem,2rem+3.4vw,5rem)] leading-none tracking-[-0.06em] tabular-nums", sobrou < 0 && "text-[var(--pop)]")}>
        {formatarMoeda(Math.round(sobrou)).replace(/,\d{2}$/, "")}
      </p>
      {comparacao ? <p className="cartao-apoio mt-4 text-center text-[15px]">{comparacao}</p> : null}
      {contasFixasAtivas === 0 ? (
        <p className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-3 text-center">
          <span className="cartao-apoio text-[15px]">Falta descontar aluguel, água e luz.</span>
          <button type="button" onClick={() => setAberto(true)} className="btn-pop">
            Cadastrar contas fixas
          </button>
        </p>
      ) : null}

      {movimentos.length > 0 ? (
        <>
          <BarrasDoPeriodo className="mt-8" altura={190} hoje={mesAtual ? hoje : undefined} dias={diasDoPeriodo(movimentos, hoje, mesAtual)} />
          <p className="cartao-apoio mt-3 flex justify-center gap-6 text-sm" aria-hidden>
            <span className="flex items-center gap-2">
              <span className="h-3 w-5 rounded-full bg-[var(--barra)]" /> Entrou
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-5 rounded-full bg-[var(--barra-saida)]" /> Saiu
            </span>
          </p>
        </>
      ) : null}

      <dl
        className="mt-8 grid grid-cols-2 gap-2 md:grid-cols-[repeat(var(--n),minmax(0,1fr))] [&>*:first-child:nth-last-child(odd)]:max-md:col-span-2"
        style={{ "--n": numeros.length } as React.CSSProperties}
      >
        {numeros.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex min-w-0 flex-col-reverse rounded-[20px] bg-[var(--trilho)] px-2 py-4 text-center">
            <dt className="cartao-apoio mt-1.5 truncate text-sm">{rotulo}</dt>
            <dd className="truncate text-lg tracking-[-0.03em] tabular-nums sm:text-xl">{valor}</dd>
          </div>
        ))}
      </dl>

      {aberto ? (
        <ContasFixasFolha
          tenantSlug={tenantSlug}
          onClose={() => {
            setAberto(false);
            if (onAtualizar) onAtualizar();
            else router.refresh();
          }}
        />
      ) : null}
    </section>
  );
}
