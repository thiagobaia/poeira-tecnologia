"use client";

import { useAbrirConversa } from "@/components/tenant/conversas/abrir-conversa";
import { Button } from "@/components/ui/button";
import { TextareaField } from "@/components/ui/textarea-field";
import { useState } from "react";

type WhatsAppNotificarModalProps = {
  tenantSlug: string;
  nome: string;
  telefone: string;
  mensagemInicial: string;
  titulo?: string;
  onClose: () => void;
};

export function WhatsAppNotificarModal({
  tenantSlug,
  nome,
  telefone,
  mensagemInicial,
  titulo = "Notificar via WhatsApp",
  onClose,
}: WhatsAppNotificarModalProps) {
  const { abrir, abrindo } = useAbrirConversa(tenantSlug);
  const [mensagem, setMensagem] = useState(mensagemInicial);

  async function handleEnviar() {
    await abrir({ telefone, nome }, mensagem);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-[28px] bg-surface p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">{titulo}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted transition-colors hover:text-foreground"
          >
            Fechar
          </button>
        </div>

        <TextareaField
          id="mensagemWhatsApp"
          name="mensagemWhatsApp"
          label="Mensagem"
          value={mensagem}
          onChange={(event) => setMensagem(event.target.value)}
          required={false}
        />

        <div className="mt-4 flex gap-3">
          <Button type="button" disabled={abrindo} onClick={() => void handleEnviar()}>
            Abrir conversa
          </Button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:text-accent"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
