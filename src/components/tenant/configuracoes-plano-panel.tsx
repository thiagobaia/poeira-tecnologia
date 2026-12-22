"use client";

import { plural } from "@/lib/plural";
import { Button } from "@/components/ui/button";
import { formatarMoeda } from "@/lib/format";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { toast } from "sonner";

type ConfiguracoesPlanoPanelProps = {
  precosUrl: string;
  plano: {
    statusConta: string;
    statusContaLabel: string;
    trialExpiraEm: string | null;
    diasRestantesTrial: number | null;
    planoNome: string | null;
    planoPreco: string | null;
    subscriptionStatus: string | null;
  };
};

function CancelarAssinaturaModal({
  onConfirm,
  onCancel,
  isPending,
  returnFocusRef,
}: {
  onConfirm: () => void;
  onCancel: () => void;
  isPending: boolean;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  const tituloId = useId();
  const descricaoId = useId();
  const painelRef = useRef<HTMLDivElement>(null);
  const isPendingRef = useRef(isPending);
  const onCancelRef = useRef(onCancel);

  isPendingRef.current = isPending;
  onCancelRef.current = onCancel;

  useEffect(() => {
    const focoInicial = painelRef.current?.querySelector<HTMLButtonElement>(
      "[data-cancelar-assinatura-foco-inicial]",
    );
    focoInicial?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPendingRef.current) {
        event.preventDefault();
        onCancelRef.current();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    const trigger = returnFocusRef.current;

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      trigger?.focus();
    };
  }, [returnFocusRef]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={tituloId}
      aria-describedby={descricaoId}
    >
      <div
        ref={painelRef}
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-card"
      >
        <h3 id={tituloId} className="text-lg font-semibold text-foreground">
          Cancelar assinatura
        </h3>
        <p
          id={descricaoId}
          className="mt-3 text-sm leading-relaxed text-muted"
        >
          Ao cancelar, a cobrança automática no cartão será encerrada e o acesso
          ao sistema será bloqueado.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="ghost"
            disabled={isPending}
            onClick={onCancel}
            data-cancelar-assinatura-foco-inicial
          >
            Manter assinatura
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={() => void onConfirm()}
          >
            {isPending ? "Cancelando…" : "Confirmar cancelamento"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ConfiguracoesPlanoPanel({
  precosUrl,
  plano,
}: ConfiguracoesPlanoPanelProps) {
  const router = useRouter();
  const [mostrarCancelamento, setMostrarCancelamento] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const cancelarTriggerRef = useRef<HTMLButtonElement>(null);

  const podeCancelar =
    plano.statusConta === "ATIVO" && plano.subscriptionStatus === "ATIVA";

  async function confirmarCancelamento() {
    if (cancelando) return;
    setCancelando(true);
    try {
      const res = await fetch("/api/dashboard/assinatura/cancelar", {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        toast.error(
          data.error?.trim() ||
            "Não foi possível cancelar a assinatura. Tente novamente.",
        );
        return;
      }
      toast.success("Assinatura cancelada.");
      setMostrarCancelamento(false);
      router.refresh();
    } catch {
      toast.error("Erro ao cancelar a assinatura. Tente novamente.");
    } finally {
      setCancelando(false);
    }
  }

  return (
    <div className="space-y-6">
      <section data-tom="noite" className="cartao flex flex-wrap items-end justify-between gap-6 p-6 sm:p-8">
        <div>
          <p className="cartao-apoio text-[15px]">{plano.planoNome ? `Plano ${plano.planoNome}` : "Seu plano"}</p>
          <p className="mt-2 text-[40px] leading-none tracking-[-0.055em] tabular-nums">
            {plano.planoNome && plano.planoPreco ? formatarMoeda(plano.planoPreco) : plano.statusContaLabel}
          </p>
          <p className="cartao-apoio mt-3 text-[15px]">
            {plano.statusConta === "TRIAL" && plano.diasRestantesTrial !== null
              ? plano.diasRestantesTrial > 0
                ? `${plural(plano.diasRestantesTrial, "Falta", "Faltam")} ${plano.diasRestantesTrial} ${plural(plano.diasRestantesTrial, "dia", "dias")} de teste${plano.trialExpiraEm ? `, até ${plano.trialExpiraEm}` : ""}`
                : "O teste acabou"
              : plano.planoNome && plano.planoPreco
                ? `por mês, ${plano.statusContaLabel.toLowerCase()}`
                : plano.planoNome
                  ? null
                  : "Nenhum plano vinculado"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {podeCancelar ? (
            <button ref={cancelarTriggerRef} type="button" onClick={() => setMostrarCancelamento(true)} className="cartao-apoio min-h-11 px-4 text-[15px] hover:underline">
              Cancelar assinatura
            </button>
          ) : null}
          <a href={precosUrl} target="_blank" rel="noopener noreferrer" className="btn-pop">
            Mudar de plano
          </a>
        </div>
      </section>

      {mostrarCancelamento ? (
        <CancelarAssinaturaModal
          isPending={cancelando}
          returnFocusRef={cancelarTriggerRef}
          onCancel={() => setMostrarCancelamento(false)}
          onConfirm={() => void confirmarCancelamento()}
        />
      ) : null}
    </div>
  );
}
