"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type EncerrarAcessoCardProps = {
  painelLabel: string;
  onConfirm: () => Promise<{ success: boolean; message: string }>;
  descricao?: string;
};

export function EncerrarAcessoCard({
  painelLabel,
  onConfirm,
  descricao,
}: EncerrarAcessoCardProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function confirmar() {
    startTransition(async () => {
      const result = await onConfirm();
      if (result.success) {
        toast.success(result.message);
        setOpen(false);
        router.push("/dashboard");
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="rounded-2xl border border-[color:var(--error)]/35 bg-[color:var(--error)]/5 p-6">
      <p className="text-base font-semibold text-foreground">Encerrar acesso a este painel</p>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">
        {descricao ??
          `Você perderá o acesso ao painel de ${painelLabel}. Suas compras não são apagadas — você pode reativar comprando novamente.`}
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 rounded-xl border-2 border-[color:var(--error)]/40 px-5 py-2.5 text-sm font-semibold text-[var(--error)] transition-colors hover:bg-[color:var(--error)]/10"
      >
        Encerrar acesso
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="encerrar-acesso-titulo"
          onClick={() => !pending && setOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="encerrar-acesso-titulo" className="text-lg font-semibold text-foreground">
              Tem certeza?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Você perderá acesso ao painel de {painelLabel} neste momento.
            </p>
            <div className="mt-6 flex flex-wrap justify-between gap-3">
              <button
                type="button"
                disabled={pending}
                onClick={() => setOpen(false)}
                className="rounded-xl px-5 py-2.5 text-sm font-medium text-muted transition-colors hover:text-foreground disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={confirmar}
                className="rounded-xl bg-[var(--error)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {pending ? "Encerrando..." : "Sim, encerrar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
