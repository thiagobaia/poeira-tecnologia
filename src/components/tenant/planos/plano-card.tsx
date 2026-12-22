"use client";

import type { PlanoItem } from "@/components/tenant/planos/types";
import { RowMenu } from "@/components/ui/row-menu";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import { Check } from "lucide-react";

type PlanoCardProps = {
  plano: PlanoItem;
  onEditar: () => void;
  onVerAssinantes: () => void;
  onAlternarAtivo: () => void;
  onExcluir: () => void;
};

export function PlanoCard({ plano, onEditar, onVerAssinantes, onAlternarAtivo, onExcluir }: PlanoCardProps) {
  const mostra = plano.servicos.slice(0, 5);
  const resto = plano.servicos.length - mostra.length;
  return (
    <li className={cn("cartao relative flex min-w-0 flex-col p-7 text-center", !plano.ativo && "opacity-60")}>
      <span className="absolute right-4 top-4">
        <RowMenu
          label={`Ações de ${plano.nome}`}
          itens={[
            { label: "Editar", onSelect: onEditar },
            { label: "Ver assinantes", onSelect: onVerAssinantes },
            { label: plano.ativo ? "Desativar" : "Ativar", onSelect: onAlternarAtivo },
            { label: "Excluir", destrutivo: true, onSelect: onExcluir },
          ]}
        />
      </span>
      <h3 className="px-8 text-xl font-medium tracking-[-0.03em]">{plano.nome}</h3>
      <p className="mt-5 text-[46px] leading-none tracking-[-0.06em] tabular-nums">{formatarMoeda(plano.preco).replace(/,00$/, "")}</p>
      <p className="cartao-apoio mt-2.5 text-[15px]">
        a cada {plano.duracaoDias} dias, {plano.limiteUsos == null ? "sem limite" : `${plano.limiteUsos} ${plano.limiteUsos === 1 ? "uso" : "usos"}`}
      </p>
      <ul className="my-7 grid justify-center gap-2.5 text-left text-[15px]">
        {mostra.map((s) => (
          <li key={s.id} className="flex items-center gap-2.5">
            <Check className="size-4 shrink-0" strokeWidth={2} aria-hidden />
            {s.nome}
          </li>
        ))}
        {resto > 0 ? <li className="cartao-apoio pl-[26px]">e mais {resto}</li> : null}
      </ul>
      <button type="button" onClick={onVerAssinantes} className="btn-suave mt-auto w-full">
        {plano.ativo ? (plano.totalAssinantes === 0 ? "Ninguém assinou ainda" : `${plano.totalAssinantes} ${plano.totalAssinantes === 1 ? "assinante" : "assinantes"}`) : "Desativado"}
      </button>
    </li>
  );
}
