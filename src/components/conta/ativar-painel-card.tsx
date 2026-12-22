"use client";

import { ArrowRight, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { toast } from "sonner";

type AtivarPainelCardProps = {
  /** Ícone já renderizado (componentes não atravessam pro cliente). */
  icone: ReactNode;
  titulo: string;
  descricao: string;
  beneficios: string[];
  cta: string;
  onAtivar: () => Promise<{ success: boolean; message: string }>;
};

/** Convite pra ativar um painel da conta (Ferramentas, Serviços). */
export function AtivarPainelCard({
  icone,
  titulo,
  descricao,
  beneficios,
  cta,
  onAtivar,
}: AtivarPainelCardProps) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function ativar() {
    startTransition(async () => {
      const result = await onAtivar();
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });
  }

  return (
    <div className="mx-auto max-w-xl py-4 sm:py-10">
      <div
        data-tour="ativar-painel"
        className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent">
          {icone}
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
          {titulo}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">{descricao}</p>
        <ul className="mt-5 space-y-2.5">
          {beneficios.map((b) => (
            <li key={b} className="flex items-start gap-2.5 text-[15px] text-foreground">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
              {b}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={ativar}
          disabled={pending}
          className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-6 text-[15px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60 sm:w-auto"
        >
          {pending ? "Ativando…" : cta}
          {pending ? null : <ArrowRight className="h-4 w-4" aria-hidden />}
        </button>
        <p className="mt-3 text-[13px] text-muted">
          Sem custo pra ativar. Você só paga pelo que comprar ou contratar.
        </p>
      </div>
    </div>
  );
}
