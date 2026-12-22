"use server";

import {
  ensureSessaoAtiva,
  enviarMensagemViaBaileys,
  getEstado,
} from "@/lib/baileys-sessions";
import { prisma } from "@/lib/prisma";
import { enviarOficial, oficialAtivo } from "@/lib/whatsapp-oficial";
import { buildWhatsAppLink, formatarJidWhatsApp } from "@/lib/whatsapp";

export type EnviarMensagemWhatsAppResult = {
  enviado: boolean;
  via: "baileys" | "oficial" | "wa.me";
  link: string;
  sessaoPerdida?: boolean;
};

export async function enviarMensagemWhatsApp(
  unidadeId: string,
  telefoneCliente: string,
  mensagem: string,
): Promise<EnviarMensagemWhatsAppResult> {
  const link = buildWhatsAppLink(telefoneCliente, mensagem);
  const telefoneFormatado = formatarJidWhatsApp(telefoneCliente);

  try {
    const oficial = await oficialAtivo(unidadeId);
    if (oficial) {
      const r = await enviarOficial(oficial, telefoneFormatado, mensagem);
      if (!r.ok) console.log("[WhatsApp] API oficial:", r.erro);
      return { enviado: r.ok, via: "oficial", link };
    }

    const config = await prisma.tenantSiteConfig.findUnique({
      where: { unidadeId },
      select: { whatsappConectado: true },
    });
    const dbConectado = config?.whatsappConectado ?? false;

    let estado = getEstado(unidadeId);
    console.log("[WhatsApp] Tentando enviar para:", telefoneFormatado);
    console.log("[WhatsApp] Sessão estado:", estado);
    console.log("[WhatsApp] DB whatsappConectado:", dbConectado);

    if (estado !== "CONECTADO") {
      estado = await ensureSessaoAtiva(unidadeId);
      console.log("[WhatsApp] Sessão estado após restauração:", estado);
    }

    if (dbConectado && estado !== "CONECTADO") {
      console.log("[WhatsApp] Resultado: sessão perdida (DB conectado, memória vazia)");
      return {
        enviado: false,
        via: "baileys",
        link,
        sessaoPerdida: true,
      };
    }

    if (estado === "CONECTADO") {
      const enviado = await enviarMensagemViaBaileys(
        unidadeId,
        telefoneCliente,
        mensagem,
      );
      console.log("[WhatsApp] Resultado:", enviado ? "enviado" : "falhou");
      return { enviado, via: "baileys", link };
    }
  } catch (error) {
    console.log("[WhatsApp] Erro ao enviar:", error);
  }

  console.log("[WhatsApp] Resultado: fallback wa.me");
  return { enviado: false, via: "wa.me", link };
}
