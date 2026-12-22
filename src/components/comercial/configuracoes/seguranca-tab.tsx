"use client";

import {
  trocarSenhaComercial,
  type ConfigActionState,
} from "@/actions/comercial/configuracoes";
import {
  SettingCard,
  configInputClass,
  configLabelClass,
  configPrimaryButtonClass,
} from "@/components/comercial/configuracoes/setting-card";
import { PasswordInput } from "@/components/ui/password-input";
import { cn } from "@/lib/cn";
import { Check, Minus } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initial: ConfigActionState = { success: false, message: "" };

function useToast(state: ConfigActionState) {
  useEffect(() => {
    if (!state.message) return;
    if (state.success) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

type Requisito = { label: string; ok: boolean };

function checarSenha(senha: string): Requisito[] {
  return [
    { label: "Mínimo 8 caracteres", ok: senha.length >= 8 },
    { label: "Ao menos 1 letra maiúscula", ok: /[A-Z]/.test(senha) },
    { label: "Ao menos 1 número", ok: /\d/.test(senha) },
  ];
}

export function SegurancaTab() {
  const [state, action, pending] = useActionState(
    trocarSenhaComercial,
    initial,
  );
  useToast(state);

  const [nova, setNova] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const requisitos = checarSenha(nova);
  const naoConfere = confirmar.length > 0 && confirmar !== nova;

  return (
    <div className="space-y-4">
      <SettingCard
        title="Senha"
        description="Alteração exige a senha atual. Mínimo 8 caracteres."
        footer={
          <button
            type="submit"
            form="senha-form"
            disabled={pending}
            className={configPrimaryButtonClass}
          >
            {pending ? "Salvando…" : "Alterar senha"}
          </button>
        }
      >
        <form id="senha-form" action={action} className="space-y-4">
          <div>
            <label className={configLabelClass} htmlFor="senhaAtual">
              Senha atual
            </label>
            <PasswordInput
              id="senhaAtual"
              name="senhaAtual"
              autoComplete="current-password"
              className={configInputClass}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={configLabelClass} htmlFor="novaSenha">
                Nova senha
              </label>
              <PasswordInput
                id="novaSenha"
                name="novaSenha"
                autoComplete="new-password"
                value={nova}
                onChange={(e) => setNova(e.target.value)}
                className={configInputClass}
                required
                minLength={8}
              />
            </div>
            <div>
              <label className={configLabelClass} htmlFor="confirmarSenha">
                Confirmar
              </label>
              <PasswordInput
                id="confirmarSenha"
                name="confirmarSenha"
                autoComplete="new-password"
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
                aria-invalid={naoConfere ? true : undefined}
                className={cn(
                  configInputClass,
                  naoConfere && "border-red-500/50 focus:border-red-500/60",
                )}
                required
                minLength={8}
              />
              {naoConfere ? (
                <p className="mt-1 text-xs text-red-500">
                  A confirmação não confere.
                </p>
              ) : null}
            </div>
          </div>
          {nova.length > 0 ? (
            <ul className="space-y-1 text-xs">
              {requisitos.map((r) => (
                <li
                  key={r.label}
                  className={cn(
                    "flex items-center gap-1.5",
                    r.ok ? "text-emerald-600" : "text-muted",
                  )}
                >
                  {r.ok ? (
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <Minus className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {r.label}
                </li>
              ))}
            </ul>
          ) : null}
        </form>
      </SettingCard>

      <SettingCard
        title="Sessões ativas"
        description="Dispositivos onde você está conectado."
      >
        <div className="flex items-start gap-3 rounded-lg border border-dashed border-border/70 bg-[color-mix(in_srgb,var(--muted)_3%,transparent)] p-4">
          <div>
            <p className="text-sm font-medium text-foreground">
              Em breve
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Listagem de dispositivos, IP e último acesso; encerrar sessões
              individualmente. Depende da infra de sessão NextAuth.
            </p>
          </div>
        </div>
      </SettingCard>

      <SettingCard
        title="Autenticação em 2 etapas"
        description="Camada extra usando app autenticador."
        footer={
          <button
            type="button"
            disabled
            className={cn(configPrimaryButtonClass, "cursor-not-allowed")}
            title="Em breve"
          >
            Configurar
          </button>
        }
      >
        <p className="text-sm text-muted">
          Estamos preparando o suporte a TOTP (Google Authenticator, 1Password).
          Você será avisado por e-mail quando estiver disponível.
        </p>
      </SettingCard>
    </div>
  );
}
