"use client";

import type { AgendaActionState } from "@/actions/tenant/agenda";
import {
  montarMensagemWhatsAppAgendamento,
  type WhatsAppTemplatesConfig,
} from "@/lib/whatsapp-templates";
import { toast } from "sonner";

type AgendaWhatsappOutcomeHandlers = {
  onClose: () => void;
  onRefresh: () => void;
  templates: WhatsAppTemplatesConfig;
  /** Abre a conversa do cliente com a mensagem já escrita. */
  onConversar: (quem: { telefone: string; nome: string }, mensagem: string) => void;
  successMessage?: string;
};

/** Processa feedback de WhatsApp após ação da agenda e fecha o modal em seguida. */
export function processAgendaWhatsappOutcome(
  state: AgendaActionState,
  {
    onClose,
    onRefresh,
    templates,
    onConversar,
    successMessage = "Agendamento confirmado",
  }: AgendaWhatsappOutcomeHandlers,
): void {
  const envio = state.whatsappEnvio;

  onRefresh();
  toast.success(successMessage);

  if (envio?.sucesso) {
    toast.success("Cliente avisado");
  } else {
    let action: { label: string; onClick: () => void } | undefined;

    if (state.whatsapp) {
      const mensagem = montarMensagemWhatsAppAgendamento(
        state.whatsapp.tipo,
        templates,
        state.whatsapp.dados,
      );
      const { telefone, nome } = state.whatsapp.dados;
      action = { label: "Abrir conversa", onClick: () => onConversar({ telefone, nome }, mensagem) };
    }

    toast.warning("Avise o cliente manualmente", {
      duration: 8000,
      action,
    });
  }

  // Don't return this timer as effect cleanup — a re-render would cancel close.
  window.setTimeout(onClose, 1600);
}
