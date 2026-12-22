"use client";

import type { RankingProfissionalItem } from "@/actions/tenant/financeiro";
import { Cartao } from "@/components/tenant/inicio/cartao";
import { formatarMoeda } from "@/lib/format";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { UsersRound } from "lucide-react";

const iniciais = (nome: string) => {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "?") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};

/** Quem gerou quanto e a parte de cada um. */
export function FinanceiroRankingTable({
  ranking,
  nicho,
  className,
}: {
  ranking: RankingProfissionalItem[];
  nicho?: string | null;
  className?: string;
}) {
  const v = vocabDe(nicho);
  const total = ranking.reduce((soma, item) => soma + (Number(item.receita) || 0), 0);
  return (
    <Cartao icone={UsersRound} titulo="Comissões" className={className}>
      {ranking.length === 0 ? (
        <p className="cartao-apoio my-auto py-10 text-center text-[15px]">Nenhum atendimento no período.</p>
      ) : (
        <ul className="mt-4 flex flex-1 flex-col justify-around gap-6 pt-2">
          {ranking.map((item) => {
            const parte = total > 0 ? Math.round(((Number(item.receita) || 0) / total) * 100) : 0;
            return (
              <li key={item.profissionalId}>
                <div className="flex items-center gap-3">
                  <span className="cartao-icone grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-medium" aria-hidden>
                    {iniciais(item.profissionalNome)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{item.profissionalNome}</p>
                    <p className="cartao-apoio truncate text-[13px]">
                      {item.atendimentos} {item.atendimentos === 1 ? "atendimento" : "atendimentos"}
                      {item.comissaoLancada ? "" : ", comissão pendente"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[19px] tracking-[-0.03em] tabular-nums">{formatarMoeda(item.valorComissao)}</p>
                    <p className="cartao-apoio text-[13px]">
                      {item.percentualComissao !== null ? `${item.percentualComissao}% de comissão` : "comissão"}
                    </p>
                  </div>
                </div>
                <span className="mt-3 block h-2.5 overflow-hidden rounded-full bg-[var(--trilho)]" aria-hidden>
                  <span className="barra-estica block h-full rounded-full bg-[var(--accent)]" style={{ width: `${parte}%` }} />
                </span>
                <p className="cartao-apoio mt-2 flex flex-wrap justify-between gap-x-3 text-[13px] tabular-nums">
                  <span>
                    Gerou {formatarMoeda(item.receita)} ({parte}%)
                  </span>
                  <span>
                    Fica {formatarMoeda(item.valorLiquido)} pra {v.negocio}
                  </span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Cartao>
  );
}
