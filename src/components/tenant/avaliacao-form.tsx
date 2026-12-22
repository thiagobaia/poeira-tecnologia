"use client";

import {
  criarAvaliacao,
  type AvaliacaoActionState,
} from "@/actions/tenant/avaliacoes";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { SelectField } from "@/components/ui/select-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { resolveTenantHref } from "@/lib/tenant-href";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

const initialState: AvaliacaoActionState = {
  success: false,
  message: "",
};

const NOTA_OPTIONS = [
  { value: "5", label: "5 estrelas — Excelente" },
  { value: "4", label: "4 estrelas — Muito bom" },
  { value: "3", label: "3 estrelas — Bom" },
  { value: "2", label: "2 estrelas — Regular" },
  { value: "1", label: "1 estrela — Ruim" },
];

type AvaliacaoFormProps = {
  tenantSlug: string;
  basePath: string;
  clientes: Array<{ value: string; label: string }>;
};

export function AvaliacaoForm({
  tenantSlug,
  basePath,
  clientes,
}: AvaliacaoFormProps) {
  const router = useRouter();
  const action = criarAvaliacao.bind(null, tenantSlug);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const listPath = resolveTenantHref(basePath, "/avaliacoes");

  useEffect(() => {
    if (!state.message) {
      return;
    }

    if (state.success) {
      toast.success(state.message);
      router.push(listPath);
      return;
    }

    toast.error(state.message);
  }, [state, router, listPath]);

  return (
    <form action={formAction} className="space-y-4">
      <FormField
        id="autorNome"
        name="autorNome"
        label="Nome do autor"
        placeholder="Ex.: João Silva"
        hint="Nome exibido publicamente na página do estabelecimento."
        error={state.fieldErrors?.autorNome?.[0]}
      />

      <SelectField
        id="nota"
        name="nota"
        label="Nota"
        options={NOTA_OPTIONS}
        placeholder="Selecione a nota"
        error={state.fieldErrors?.nota?.[0]}
      />

      <TextareaField
        id="comentario"
        name="comentario"
        label="Comentário"
        placeholder="Descreva a experiência do cliente..."
        rows={4}
        error={state.fieldErrors?.comentario?.[0]}
      />

      {clientes.length > 0 ? (
        <SelectField
          id="clienteId"
          name="clienteId"
          label="Vincular cliente (opcional)"
          options={clientes}
          placeholder="Nenhum — avaliação anônima"
          required={false}
          hint="Opcional. Use para associar a avaliação a um cliente cadastrado."
          error={state.fieldErrors?.clienteId?.[0]}
        />
      ) : null}

      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Salvando..." : "Criar avaliação"}
        </Button>
        <Link
          href={listPath}
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:text-accent"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
