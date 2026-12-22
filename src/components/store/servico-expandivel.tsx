"use client";

import { formatarMoeda, tempoDoServico } from "@/lib/format";
import type { ServicoPublico } from "@/components/tenant-public/types";
import { useStoreInteractivityOptional } from "@/components/store/store-interactivity";
import Image from "next/image";
import { useState, type ReactNode } from "react";

type ServicoExpandivelProps = {
  servico: ServicoPublico;
  /** Conteúdo compacto (linha do menu) — se omitido, usa layout padrão */
  trigger?: (args: { open: boolean; toggle: () => void }) => ReactNode;
  className?: string;
};

export function ServicoExpandivel({
  servico,
  trigger,
  className,
}: ServicoExpandivelProps) {
  const [open, setOpen] = useState(false);
  const store = useStoreInteractivityOptional();

  const toggle = () => setOpen((v) => !v);

  return (
    <div className={className} data-servico-expandivel={open ? "open" : "closed"}>
      {trigger ? (
        trigger({ open, toggle })
      ) : (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          className="flex w-full items-start justify-between gap-3 py-3 text-left"
        >
          <div className="min-w-0">
            <p className="text-[1.05rem] font-medium">{servico.nome}</p>
            <p className="mt-0.5 text-[0.9rem] text-[var(--store-text-muted,var(--muted))]">
              {tempoDoServico(servico)}
              {servico.categoria ? ` · ${servico.categoria}` : ""}
            </p>
          </div>
          <span className="shrink-0 text-[1.05rem] font-semibold tabular-nums">
            {formatarMoeda(servico.preco)}
          </span>
        </button>
      )}

      {open ? (
        <div className="space-y-3 pb-4 pt-2" data-servico-detalhe>
          {servico.imagemUrl ? (
            <div className="relative h-44 w-full overflow-hidden rounded-xl bg-[var(--store-bg-alt,var(--surface))]">
              <Image
                src={servico.imagemUrl}
                alt={servico.nome}
                fill
                sizes="(max-width: 640px) 100vw, 480px"
                className="object-cover"
              />
            </div>
          ) : null}

          <p className="text-[0.95rem] text-[var(--store-text-muted,var(--muted))]">
            {servico.tipo === "HOSPEDAGEM" || servico.tipo === "CRECHE" ? "Cobrado " : "Duração: "}{tempoDoServico(servico)}
          </p>

          {servico.descricao ? (
            <p className="text-[0.95rem] leading-relaxed">{servico.descricao}</p>
          ) : null}

          {store ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                store.setWhatsappMensagem(
                  `Olá! Gostaria de agendar ${servico.nome} (${formatarMoeda(servico.preco)}).`,
                );
                store.openAgendamento({
                  servicoId: servico.id,
                  pularServico: true,
                });
              }}
              className="w-full rounded-xl bg-[var(--store-accent,var(--accent))] px-4 py-3 text-[0.95rem] font-semibold text-[var(--store-accent-text,#fff)]"
            >
              Agendar este serviço
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
