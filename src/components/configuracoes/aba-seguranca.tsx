"use client";

import {
  trocarSenha,
  type DashboardContaActionState,
} from "@/actions/dashboard/conta";
import { PasswordInput } from "@/components/ui/password-input";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { inputClass, labelClass, submitClass } from "./styles";

const initialState: DashboardContaActionState = {
  success: false,
  message: "",
};

export function AbaSeguranca() {
  const [senhaState, senhaAction, senhaPending] = useActionState(
    trocarSenha,
    initialState,
  );

  useEffect(() => {
    if (!senhaState.message) return;
    if (senhaState.success) {
      toast.success(senhaState.message);
      return;
    }
    toast.error(senhaState.message);
  }, [senhaState]);

  return (
    <div>
      <h3 className="text-xl font-bold text-foreground">
        <span className="mr-2" aria-hidden>
          🔐
        </span>
        Segurança
      </h3>
      <p className="mb-8 mt-1 text-base text-muted">
        Atualize sua senha de acesso.
      </p>

      <form action={senhaAction} className="space-y-6">
        <div>
          <label className={labelClass}>Senha atual</label>
          <PasswordInput
            name="senhaAtual"
            placeholder="••••••••"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Nova senha</label>
          <PasswordInput
            name="novaSenha"
            placeholder="Mínimo de 8 caracteres"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Confirmar nova senha</label>
          <PasswordInput
            name="confirmarSenha"
            placeholder="Repita a nova senha"
            className={inputClass}
          />
        </div>
        <button type="submit" disabled={senhaPending} className={submitClass}>
          {senhaPending ? "Atualizando..." : "Atualizar senha"}
        </button>
      </form>
    </div>
  );
}
