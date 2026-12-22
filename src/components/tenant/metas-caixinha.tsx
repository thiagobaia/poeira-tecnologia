"use client";

import { arquivarMeta } from "@/actions/tenant/metas";
import { Button } from "@/components/ui/button";
import { dispararConfeteUmaVez } from "@/lib/checkout-confete";
import { cn } from "@/lib/cn";
import { Trophy } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useMemo,
  useSyncExternalStore,
  useTransition,
} from "react";

/** Peças das metas "caixinha": barra, previsão, celebração. */

const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
export const reaisInteiros = (v: number) => `R$ ${inteiro.format(Math.round(v))}`;

export function textoPrevisao(dias: number | null): string | null {
  if (dias === null) return null;
  if (dias <= 0) return "Meta batida!";
  if (dias === 1) return "No seu ritmo, falta 1 dia";
  return `No seu ritmo, faltam ${dias} dias`;
}

/**
 * Barra de progresso das metas (estilo "caixinha" de banco): trilho grosso,
 * gradiente coral. `comPercentual` mostra a % dentro da barra quando cabe
 * (> 15%) e ao lado quando não cabe.
 */
export function MetaBarra({
  percentual,
  className,
  comPercentual = false,
}: {
  percentual: number;
  /** Altura e arredondamento (ex.: "h-4 rounded-lg"). */
  className?: string;
  comPercentual?: boolean;
}) {
  const p = Math.max(0, Math.min(100, percentual));
  const rotulo = `${Math.floor(p)}%`;
  const dentro = comPercentual && p > 15;
  const barra = (
    <div
      className={cn("plataforma-meta-trilho h-2.5 w-full rounded-full", className)}
      role="progressbar"
      aria-valuenow={Math.round(p)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${rotulo} da meta`}
    >
      <div
        className="plataforma-meta-preenchimento"
        style={{ width: `${p}%`, minWidth: p > 0 ? 14 : 0 }}
      />
      {dentro ? (
        <span
          className="absolute inset-y-0 flex items-center text-[11px] font-bold tabular-nums text-white"
          style={{ right: `calc(${100 - p}% + 8px)` }}
          aria-hidden
        >
          {rotulo}
        </span>
      ) : null}
    </div>
  );
  if (!comPercentual || dentro) return barra;
  return (
    <div className="flex w-full items-center gap-2">
      <div className="min-w-0 flex-1">{barra}</div>
      <span className="shrink-0 text-xs font-bold tabular-nums text-ember" aria-hidden>
        {rotulo}
      </span>
    </div>
  );
}

const CHAVE_CELEBRADA = (metaId: string) => `plataforma-meta-celebrada-${metaId}`;

/** Já mostrou a celebração dessa meta neste navegador? */
export function metaJaCelebrada(metaId: string): boolean {
  try {
    return localStorage.getItem(CHAVE_CELEBRADA(metaId)) === "1";
  } catch {
    return false;
  }
}

const semAssinatura = () => () => {};

/**
 * Meta batida que ainda não foi celebrada neste navegador (ex.: a receita
 * entrou pelo Financeiro). Lido uma vez por meta, depois da hidratação.
 */
export function useCelebracaoPendente(
  meta: { id: string; nome: string; criadaEm: string; conquistadaEm: string | null } | null,
): { metaId: string; nome: string; dias: number } | null {
  const hidratado = useSyncExternalStore(semAssinatura, () => true, () => false);
  const id = meta?.id;
  const conquistadaEm = meta?.conquistadaEm;
  const nome = meta?.nome;
  const criadaEm = meta?.criadaEm;
  return useMemo(() => {
    if (!hidratado || !id || !conquistadaEm || !nome || !criadaEm) return null;
    if (metaJaCelebrada(id)) return null;
    const dias = Math.max(
      1,
      Math.ceil((Date.parse(conquistadaEm) - Date.parse(criadaEm)) / 86_400_000),
    );
    return { metaId: id, nome, dias };
  }, [hidratado, id, conquistadaEm, nome, criadaEm]);
}

export function MetaCelebracao({
  tenantSlug,
  metaId,
  nome,
  dias,
  onCriarProxima,
  onClose,
}: {
  tenantSlug: string;
  metaId: string;
  nome: string;
  dias: number;
  onCriarProxima: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const tituloId = useId();
  const [pendente, start] = useTransition();

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_CELEBRADA(metaId), "1");
    } catch {}
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dispararConfeteUmaVez({ duracaoMs: 3000, particulas: 140 });
    }
  }, [metaId]);

  function proxima() {
    start(async () => {
      await arquivarMeta(tenantSlug, metaId);
      router.refresh();
      onCriarProxima();
    });
  }

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/55 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="w-full max-w-sm rounded-3xl border border-concreto/10 bg-surface p-8 text-center shadow-2xl"
      >
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent text-[var(--accent-contrast)]" aria-hidden>
          <Trophy className="size-8" />
        </span>
        <h2 id={tituloId} className="mt-4 font-display text-2xl font-bold text-foreground">
          Você conquistou {nome} em {dias} {dias === 1 ? "dia" : "dias"}!
        </h2>
        <p className="mt-2 text-aco">Cada atendimento registrado te trouxe até aqui.</p>
        <Button
          size="lg"
          className="mt-6 h-14 w-full text-lg"
          onClick={proxima}
          disabled={pendente}
        >
          Criar próxima meta
        </Button>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 text-sm text-aco hover:text-foreground"
        >
          Agora não
        </button>
      </div>
    </div>
  );
}
