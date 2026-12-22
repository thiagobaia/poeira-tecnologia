"use client";

import { pularMissao } from "@/actions/tenant/modulos";
import type { Missao, MissaoAcao } from "@/lib/missao-dashboard";
import { Lightbulb, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

/**
 * Uma missão por vez no card principal do dashboard. Nunca bloqueia nada:
 * o × esconde essa missão e a próxima aparece no próximo carregamento.
 */
export function MissaoCard({
  tenantSlug,
  missao,
  ocupado = false,
  onAcao,
}: {
  tenantSlug: string;
  missao: Missao;
  ocupado?: boolean;
  onAcao: (acao: MissaoAcao) => void;
}) {
  const [oculta, setOculta] = useState(false);
  const [pulando, start] = useTransition();

  if (oculta) return null;

  function pular() {
    setOculta(true);
    start(async () => {
      const r = await pularMissao(tenantSlug, missao.id);
      if (!r.success) {
        setOculta(false);
        toast.error(r.message);
      }
    });
  }

  return (
    <div
      role="region"
      aria-label="Próximo passo sugerido"
      className="relative flex flex-col items-start gap-4 cartao-folha p-5 pr-12"
    >
      <div className="flex min-w-0 items-center gap-3 sm:flex-1 sm:gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground/[0.06] text-foreground" aria-hidden>
          <Lightbulb className="size-[18px]" />
        </span>
        <p className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-foreground">
          {missao.texto}
        </p>
      </div>
      {missao.acao ? (
        <button
          type="button"
          disabled={ocupado || pulando}
          onClick={() => onAcao(missao.acao!.tipo)}
          className="h-10 shrink-0 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--foreground)_5%,var(--surface))] disabled:opacity-60"
        >
          {missao.acao.rotulo}
        </button>
      ) : null}
      <button
        type="button"
        onClick={pular}
        disabled={pulando}
        aria-label="Pular esta sugestão"
        title="Pular"
        className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-aco transition hover:bg-concreto/5 hover:text-foreground"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
