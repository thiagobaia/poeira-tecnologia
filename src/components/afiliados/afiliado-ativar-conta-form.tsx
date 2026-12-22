"use client";

import {
  ativarAfiliadoContaLogada,
  type AfiliadoCadastroState,
} from "@/actions/afiliados/cadastro";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

const initialState: AfiliadoCadastroState = { success: false, message: "" };

const inputClassName =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-base text-foreground outline-none transition-colors placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20";

type AfiliadoAtivarContaFormProps = {
  nome: string;
};

export function AfiliadoAtivarContaForm({ nome }: AfiliadoAtivarContaFormProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    ativarAfiliadoContaLogada,
    initialState,
  );

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      router.push("/afiliados/painel");
      router.refresh();
      return;
    }

    toast.error(state.message);
  }, [state, router]);

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-border bg-surface p-6">
        <p className="text-sm text-muted">
          Você já está logado como <strong className="text-foreground">{nome}</strong>. Deseja
          ativar o programa de afiliados na sua conta atual? Não é preciso criar uma conta nova.
        </p>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-foreground">
            Escolha seu código de indicação
          </label>
          <input
            name="codigoIndicacao"
            type="text"
            placeholder="MEUCODIGO"
            className={`${inputClassName} font-mono uppercase`}
            required
          />
          {state.fieldErrors?.codigoIndicacao && (
            <p className="mt-1 text-xs text-red-600">{state.fieldErrors.codigoIndicacao[0]}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-xl bg-accent py-3 text-base font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {isPending ? "Ativando..." : "Ativar programa de afiliados"}
        </button>
      </div>
    </form>
  );
}
