"use client";

import {
  atualizarPerfilUsuario,
  type DashboardContaActionState,
} from "@/actions/dashboard/conta";
import { FotoPerfilUploader } from "@/components/perfil/foto-perfil-uploader";
import { cn } from "@/lib/cn";
import { mascaraTelefoneBR } from "@/lib/phone-mask";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { helperClass, inputClass, labelClass, submitClass } from "./styles";
import type { PerfilUsuarioConfigUi } from "./types";

const initialState: DashboardContaActionState = {
  success: false,
  message: "",
};

type AbaContaProps = {
  perfilUsuario: PerfilUsuarioConfigUi;
  onFotoPerfilChange?: (fotoPerfil: string | null) => void;
  extra?: ReactNode;
};

export function AbaConta({
  perfilUsuario,
  onFotoPerfilChange,
  extra,
}: AbaContaProps) {
  const router = useRouter();
  const [perfilState, perfilAction, perfilPending] = useActionState(
    atualizarPerfilUsuario,
    initialState,
  );
  const [fotoPerfil, setFotoPerfil] = useState(perfilUsuario.fotoPerfil);
  const [telefonePerfil, setTelefonePerfil] = useState(
    perfilUsuario.telefone ? mascaraTelefoneBR(perfilUsuario.telefone) : "",
  );

  useEffect(() => {
    setFotoPerfil(perfilUsuario.fotoPerfil);
  }, [perfilUsuario.fotoPerfil]);

  useEffect(() => {
    setTelefonePerfil(
      perfilUsuario.telefone ? mascaraTelefoneBR(perfilUsuario.telefone) : "",
    );
  }, [perfilUsuario.telefone]);

  useEffect(() => {
    if (!perfilState.message) return;
    if (perfilState.success) {
      toast.success(perfilState.message);
      router.refresh();
      return;
    }
    toast.error(perfilState.message);
  }, [perfilState, router]);

  return (
    <div>
      <h3 className="text-xl font-bold text-foreground">
        <span className="mr-2" aria-hidden>
          👤
        </span>
        Conta
      </h3>
      <p className="mb-8 mt-1 text-base text-muted">
        Perfil da sua conta. As mesmas informações valem em todos os painéis.
      </p>

      <div className="mb-8">
        <FotoPerfilUploader
          fotoAtual={fotoPerfil}
          variant="dashboard"
          onUploaded={(novaFoto) => {
            setFotoPerfil(novaFoto);
            onFotoPerfilChange?.(novaFoto);
          }}
        />
      </div>

      <form action={perfilAction} className="space-y-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="nome">
              Nome
            </label>
            <input
              id="nome"
              name="nome"
              defaultValue={perfilUsuario.nome}
              className={inputClass}
              required
            />
            {perfilState.fieldErrors?.nome?.[0] ? (
              <p className="mt-1.5 text-sm text-[var(--error)]">
                {perfilState.fieldErrors.nome[0]}
              </p>
            ) : null}
          </div>
          <div>
            <label className={labelClass} htmlFor="sobrenome">
              Sobrenome
            </label>
            <input
              id="sobrenome"
              name="sobrenome"
              defaultValue={perfilUsuario.sobrenome ?? ""}
              className={inputClass}
            />
            {perfilState.fieldErrors?.sobrenome?.[0] ? (
              <p className="mt-1.5 text-sm text-[var(--error)]">
                {perfilState.fieldErrors.sobrenome[0]}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label className={labelClass} htmlFor="email-perfil">
            E-mail
          </label>
          <input
            id="email-perfil"
            name="email-display"
            type="email"
            defaultValue={perfilUsuario.email}
            readOnly
            className={cn(inputClass, "cursor-not-allowed bg-foreground/[0.03]")}
          />
          <p className={helperClass}>
            Para alterar o e-mail, entre em contato com o suporte.
          </p>
        </div>

        <div>
          <label className={labelClass} htmlFor="telefone-perfil">
            Telefone
          </label>
          <input
            id="telefone-perfil"
            name="telefone"
            type="text"
            inputMode="tel"
            value={telefonePerfil}
            onChange={(event) =>
              setTelefonePerfil(mascaraTelefoneBR(event.target.value))
            }
            placeholder="(11) 99999-9999"
            className={inputClass}
          />
          {perfilState.fieldErrors?.telefone?.[0] ? (
            <p className="mt-1.5 text-sm text-[var(--error)]">
              {perfilState.fieldErrors.telefone[0]}
            </p>
          ) : null}
        </div>

        <button type="submit" disabled={perfilPending} className={submitClass}>
          {perfilPending ? "Salvando..." : "Salvar alterações"}
        </button>
      </form>

      {extra ? <div className="mt-8">{extra}</div> : null}
    </div>
  );
}
