"use client";

import type { ProfissionalItem } from "@/components/tenant/profissionais/types";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { RowMenu } from "@/components/ui/row-menu";
import type { DiaSemana } from "@/generated/prisma/client";
import { cn } from "@/lib/cn";
import { DIAS_SEMANA } from "@/lib/dia-semana";
import { formatarMoeda } from "@/lib/format";
import Link from "next/link";

const INICIAL: Record<DiaSemana, string> = { SEG: "S", TER: "T", QUA: "Q", QUI: "Q", SEX: "S", SAB: "S", DOM: "D" };

type ProfissionalCardProps = {
  profissional: ProfissionalItem;
  /** Quanto do faturamento da equipe é dele (0 a 1). */
  parte: number;
  editHref: string;
  onToggleStatus: () => void;
  onExcluir: () => void;
  togglePending?: boolean;
};

/** Cartão da pessoa: foto grande, o que fez no mês e os dias em que atende. */
export function ProfissionalCard({ profissional: p, parte, editHref, onToggleStatus, onExcluir, togglePending = false }: ProfissionalCardProps) {
  const dias = new Set(p.diasTrabalho);
  return (
    <li className={cn("cartao relative flex min-w-0 flex-col p-6 text-center", !p.ativo && "opacity-60")}>
      <span className="absolute right-4 top-4">
        <RowMenu
          label={`Ações de ${p.nome}`}
          itens={[
            { label: "Editar", href: editHref },
            { label: p.ativo ? "Desativar" : "Ativar", disabled: togglePending, onSelect: onToggleStatus },
            { label: "Excluir", destrutivo: true, disabled: togglePending, onSelect: onExcluir },
          ]}
        />
      </span>
      <Link href={editHref} className="mx-auto rounded-3xl">
        <AvatarIniciais nome={p.nome} foto={p.foto} className="mx-auto !size-28 !text-3xl" />
        <span className="mt-4 block text-balance text-xl font-medium tracking-[-0.03em]">{p.nome}</span>
      </Link>
      <p className="mt-0.5 text-[15px] text-aco">{p.ativo ? p.especialidade : "Inativo"}</p>

      {p.faturouMes !== undefined ? (
        <div className="mt-6">
          <p className="text-[38px] leading-none tracking-[-0.05em] tabular-nums">{formatarMoeda(p.faturouMes).replace(/,00$/, "")}</p>
          <p className="mt-2 text-[15px] text-aco">fez este mês</p>
          <span className="mt-5 block h-2.5 overflow-hidden rounded-full bg-[var(--trilho)]" aria-hidden>
            <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.round(parte * 100)}%` }} />
          </span>
          <p className="mt-2 text-sm text-aco">{Math.round(parte * 100)}% da equipe</p>
        </div>
      ) : null}

      <div className="mt-auto pt-6">
        <p className="rounded-[20px] bg-[var(--trilho)] px-3 py-3.5 text-[15px]">
          {p.percentualComissao != null ? (
            <>
              {p.comissaoMes !== undefined ? <span className="font-medium tabular-nums">{formatarMoeda(p.comissaoMes)}</span> : null}
              <span className="text-aco"> de comissão ({p.percentualComissao}%)</span>
            </>
          ) : (
            <span className="text-aco">Comissão ainda não definida</span>
          )}
        </p>
        <ul className="mt-4 flex justify-center gap-1.5" aria-label={`Atende: ${p.diasTrabalho.join(", ").toLowerCase()}`}>
          {DIAS_SEMANA.map((dia) => (
            <li
              key={dia}
              aria-hidden
              className={cn("grid size-8 place-items-center rounded-full text-sm", dias.has(dia) ? "bg-foreground font-medium text-background" : "text-aco/70")}
            >
              {INICIAL[dia]}
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}
