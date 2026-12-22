"use client";

import type { FerramentaActionState } from "@/actions/admin/ferramenta-action-state";
import {
  criarVersaoFerramenta,
  editarVersaoFerramenta,
} from "@/actions/admin/ferramenta-versoes";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

export type VersaoItem = {
  id: string;
  versao: string;
  changelog: string | null;
  linkDownload: string;
  criadoEm: string;
};

const initialState: FerramentaActionState = { success: false, message: "" };

type Props = {
  ferramentaId: string;
  versao?: VersaoItem;
  onCancel: () => void;
  onSuccess: () => void;
};

export function FerramentaVersaoEditor({
  ferramentaId,
  versao,
  onCancel,
  onSuccess,
}: Props) {
  const action = versao ? editarVersaoFerramenta : criarVersaoFerramenta;
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [linkDownload, setLinkDownload] = useState(versao?.linkDownload ?? "");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      onSuccess();
      return;
    }
    toast.error(state.message);
  }, [state, onSuccess]);

  async function onFile(file: File | null) {
    if (!file) return;
    setEnviando(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("tipo", "arquivo");
      const res = await fetch("/api/admin/ferramentas/upload", {
        method: "POST",
        body,
      });
      const data = (await res.json()) as { path?: string; error?: string };
      if (!res.ok || !data.path) {
        toast.error(data.error ?? "Falha no upload.");
        return;
      }
      setLinkDownload(data.path);
      toast.success("Arquivo enviado.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="ferramentaId" value={ferramentaId} />
      {versao ? <input type="hidden" name="id" value={versao.id} /> : null}
      <input type="hidden" name="linkDownload" value={linkDownload} />
      <FormField
        id="versao"
        name="versao"
        label="Versão"
        placeholder="1.0"
        defaultValue={versao?.versao}
        error={state.fieldErrors?.versao?.[0]}
      />
      <TextareaField
        id="changelog"
        name="changelog"
        label="Changelog"
        required={false}
        rows={4}
        defaultValue={versao?.changelog ?? ""}
        error={state.fieldErrors?.changelog?.[0]}
      />
      <div className="space-y-2">
        <FormField
          id="linkDownloadVisible"
          name="linkDownloadVisible"
          label="Link de download (URL externa ou arquivo enviado)"
          required={false}
          value={linkDownload}
          onChange={(e) => setLinkDownload(e.target.value)}
          error={state.fieldErrors?.linkDownload?.[0]}
        />
        <label className="block text-sm text-muted">
          Trocar arquivo
          <input
            type="file"
            className="mt-1 block w-full text-sm"
            disabled={enviando}
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isPending || enviando || !linkDownload}>
          {isPending
            ? "Salvando..."
            : versao
              ? "Salvar alterações"
              : "Publicar versão"}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
