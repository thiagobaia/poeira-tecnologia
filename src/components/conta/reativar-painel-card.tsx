"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

type ReativarPainelCardProps = {
  painelLabel: string;
  onReativar: () => Promise<{ success: boolean; message: string }>;
};

/** Tela mostrada quando o próprio cliente desativou o acesso a um painel. */
export function ReativarPainelCard({ painelLabel, onReativar }: ReativarPainelCardProps) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function reativar() {
    startTransition(async () => {
      const result = await onReativar();
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center shadow-card">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-[26px]">
          🔒
        </span>
        <h1 className="mt-5 font-display text-xl font-bold text-foreground">
          Você desativou o acesso a este painel
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          Se mudou de ideia, pode reativar a qualquer momento.
        </p>
        <button
          type="button"
          onClick={reativar}
          disabled={pending}
          className="mt-6 inline-flex min-h-11 w-auto max-w-max items-center justify-center rounded-[8px] bg-accent px-[1.5rem] py-[0.6rem] text-[0.9rem] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Reativando…" : "Reativar acesso ao painel"}
        </button>
        <p className="mt-4 text-[13px] text-muted">
          Painel de {painelLabel}. Seus dados continuam salvos.
        </p>
      </div>
    </main>
  );
}
