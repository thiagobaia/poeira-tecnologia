"use client";

import { salvarNotificacoesEmail } from "@/actions/conta/painel";
import { cn } from "@/lib/cn";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

const ESTADO_INICIAL = { success: false, message: "" };

type NotificacoesEmailToggleProps = {
  ativo: boolean;
  descricao: string;
};

export function NotificacoesEmailToggle({ ativo, descricao }: NotificacoesEmailToggleProps) {
  const [state, formAction, pending] = useActionState(salvarNotificacoesEmail, ESTADO_INICIAL);

  useEffect(() => {
    if (!state.message) return;
    if (state.success) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <form
      action={formAction}
      className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5"
    >
      <div className="min-w-0">
        <p className="text-base font-semibold text-foreground">Notificações por e-mail</p>
        <p className="mt-1 text-sm text-muted">{descricao}</p>
      </div>
      <input type="hidden" name="notificacoesEmail" value={(!ativo).toString()} />
      <button
        type="submit"
        disabled={pending}
        aria-pressed={ativo}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60",
          ativo ? "bg-accent" : "bg-foreground/15",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform",
            ativo ? "translate-x-[22px]" : "translate-x-0.5",
          )}
        />
      </button>
    </form>
  );
}
