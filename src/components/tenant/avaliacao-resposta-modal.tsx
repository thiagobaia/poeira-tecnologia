"use client";

import {
  responderAvaliacao,
  type AvaliacaoActionState,
  type AvaliacaoItem,
} from "@/actions/tenant/avaliacoes";
import { Janela } from "@/components/ui/janela";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: AvaliacaoActionState = {
  success: false,
  message: "",
};

type AvaliacaoRespostaModalProps = {
  tenantSlug: string;
  avaliacao: AvaliacaoItem;
  onClose: () => void;
};

export function AvaliacaoRespostaModal({
  tenantSlug,
  avaliacao,
  onClose,
}: AvaliacaoRespostaModalProps) {
  const router = useRouter();
  const action = responderAvaliacao.bind(null, tenantSlug);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [resposta, setResposta] = useState(avaliacao.resposta ?? "");

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      router.refresh();
      onClose();
      return;
    }

    toast.error(state.message);
  }, [state, onClose, router]);

  return (
    <Janela titulo={avaliacao.autorNome} onClose={onClose}>
      <blockquote className="text-pretty text-center text-xl leading-snug tracking-[-0.02em]">{avaliacao.comentario || "Deu só a nota"}</blockquote>
      <form action={formAction} className="mt-6 grid gap-4">
        <input type="hidden" name="id" value={avaliacao.id} />
        <textarea
          id="resposta"
          name="resposta"
          autoFocus
          aria-label="Sua resposta"
          placeholder="Sua resposta"
          rows={4}
          value={resposta}
          onChange={(event) => setResposta(event.target.value)}
          className={PANEL_INPUT_CLASS}
        />
        {state.fieldErrors?.resposta?.[0] ? <p className="text-[15px] text-error">{state.fieldErrors.resposta[0]}</p> : null}
        <button type="submit" disabled={isPending} className="btn-tinta w-full justify-center">
          {isPending ? "Salvando…" : "Responder"}
        </button>
      </form>
    </Janela>
  );
}
