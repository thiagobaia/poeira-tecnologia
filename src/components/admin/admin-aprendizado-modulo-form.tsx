"use client";

import {
  atualizarModulo,
  criarModulo,
  type AprendizadoActionState,
} from "@/actions/admin/aprendizado";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { TextareaField } from "@/components/ui/textarea-field";
import { LEARNING_PAINEL_OPTIONS } from "@/lib/learning-paineis";
import type { NichoValue } from "@/lib/nicho";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: AprendizadoActionState = { success: false, message: "" };

type AdminAprendizadoModuloFormProps = {
  mode: "create" | "edit";
  nicho?: NichoValue;
  modulo?: {
    id: string;
    titulo: string;
    descricao: string | null;
    painel: string;
    ativo: boolean;
  };
};

export function AdminAprendizadoModuloForm({
  mode,
  modulo,
  nicho = "BARBEARIA",
}: AdminAprendizadoModuloFormProps) {
  const router = useRouter();
  const action = mode === "create" ? criarModulo : atualizarModulo;
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [ativo, setAtivo] = useState(modulo?.ativo ?? true);

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      if (mode === "create" && state.moduloId) {
        router.push(`/admin/aprendizado/${state.moduloId}`);
      } else {
        router.refresh();
      }
      return;
    }

    toast.error(state.message);
  }, [state, router, mode]);

  return (
    <form action={formAction} className="space-y-4">
      {mode === "edit" && modulo ? (
        <input type="hidden" name="id" value={modulo.id} />
      ) : null}
      <input type="hidden" name="ativo" value={ativo ? "true" : "false"} />
      {mode === "create" ? (
        <input type="hidden" name="nicho" value={nicho} />
      ) : null}

      <FormField
        id="titulo"
        name="titulo"
        label="Título do módulo"
        placeholder="Módulo 1 — Introdução"
        defaultValue={modulo?.titulo}
        error={state.fieldErrors?.titulo?.[0]}
      />

      <TextareaField
        id="descricao"
        name="descricao"
        label="Descrição (opcional)"
        placeholder="Uma frase curta sobre o módulo"
        rows={2}
        required={false}
        defaultValue={modulo?.descricao ?? ""}
        error={state.fieldErrors?.descricao?.[0]}
      />

      <SelectField
        id="painel"
        name="painel"
        label="Painel destino"
        defaultValue={modulo?.painel}
        options={LEARNING_PAINEL_OPTIONS.map((option) => ({
          value: option.value,
          label: option.label,
        }))}
        error={state.fieldErrors?.painel?.[0]}
      />

      <div className="flex items-center justify-between gap-4 rounded-xl border border-border px-4 py-3">
        <div>
          <p className="text-sm font-medium text-foreground">Módulo ativo</p>
          <p className="text-xs text-muted">
            Módulos inativos ficam ocultos para os usuários.
          </p>
        </div>
        <Switch checked={ativo} onCheckedChange={setAtivo} />
      </div>

      <Button type="submit" disabled={isPending}>
        {mode === "create" ? "Criar módulo" : "Salvar alterações"}
      </Button>
    </form>
  );
}
