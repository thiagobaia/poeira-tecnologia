"use server";

import { notificarAdmin } from "@/lib/admin-notificacoes";
import { enviarEmailNovoLead } from "@/lib/email";
import { ipDaRequisicao } from "@/lib/legal";
import {
  digitosWhatsapp,
  linkWhatsappLead,
  mascararWhatsapp,
  ORIGENS_LEAD,
  whatsappValido,
} from "@/lib/lead-contato";
import { NICHO_LABELS } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

/** Pra onde vai o aviso de lead novo. */
const EMAIL_AVISO_LEAD = "thiagosb.py@gmail.com";

export type LeadContatoState = {
  success: boolean;
  message: string;
  fieldErrors?: Partial<Record<"nomeNegocio" | "whatsapp", string>>;
};

const entradaSchema = z.object({
  nomeNegocio: z
    .string()
    .trim()
    .min(2, "Digite o nome do seu negócio.")
    .max(60, "Nome muito longo."),
  whatsapp: z.string().max(30),
  nicho: z.enum(["BARBEARIA", "PETSHOP", "ESTETICA"]),
  origem: z.enum(ORIGENS_LEAD),
  /** Honeypot: campo invisível que só robô preenche. */
  site: z.string().max(0).optional(),
});

const tentativasPorIp = new Map<string, { count: number; resetAt: number }>();

function limiteEstourado(ip: string | null): boolean {
  if (!ip) return false;
  const agora = Date.now();
  const atual = tentativasPorIp.get(ip);
  if (atual && agora < atual.resetAt) {
    if (atual.count >= 10) return true;
    atual.count++;
  } else {
    tentativasPorIp.set(ip, { count: 1, resetAt: agora + 60 * 60 * 1000 });
  }
  if (tentativasPorIp.size > 1000) {
    for (const [k, v] of tentativasPorIp) if (agora > v.resetAt) tentativasPorIp.delete(k);
  }
  return false;
}

/** "A gente monta pra você": guarda o lead, avisa no sino e por e-mail. */
export async function enviarLeadContato(entrada: unknown): Promise<LeadContatoState> {
  const parsed = entradaSchema.safeParse(entrada);
  if (!parsed.success) {
    const erros = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      message: erros.nomeNegocio?.[0] ?? "Confira os campos.",
      fieldErrors: { nomeNegocio: erros.nomeNegocio?.[0] },
    };
  }
  const { nomeNegocio, nicho, origem, site } = parsed.data;
  if (site) return { success: false, message: "Não foi possível enviar." };
  const whatsapp = digitosWhatsapp(parsed.data.whatsapp);
  if (!whatsappValido(whatsapp)) {
    const erro = "Digite o WhatsApp com DDD: (DD) 9XXXX-XXXX.";
    return { success: false, message: erro, fieldErrors: { whatsapp: erro } };
  }
  if (limiteEstourado(await ipDaRequisicao())) {
    return { success: false, message: "Muitos envios daqui. Tente de novo mais tarde." };
  }

  try {
    await prisma.leadContato.create({ data: { nomeNegocio, whatsapp, nicho, origem } });
  } catch (error) {
    console.error("[lead-contato] Falha ao salvar:", error);
    return { success: false, message: "Não foi possível enviar. Tente novamente." };
  }

  const formatado = mascararWhatsapp(whatsapp);
  await notificarAdmin({
    tipo: "NOVO_LEAD",
    titulo: `Novo lead: ${nomeNegocio} (${NICHO_LABELS[nicho]}) quer que monte`,
    descricao: `WhatsApp ${formatado}`,
    url: "/admin/prospeccao/negocios",
  });

  try {
    const { error } = await enviarEmailNovoLead({
      para: EMAIL_AVISO_LEAD,
      negocio: nomeNegocio,
      whatsapp: formatado,
      nicho: NICHO_LABELS[nicho],
      linkWhatsapp: linkWhatsappLead(whatsapp, nomeNegocio),
    });
    if (error) console.error("[lead-contato] Resend recusou o e-mail:", error);
  } catch (error) {
    console.error("[lead-contato] Falha ao enviar e-mail:", error);
  }

  return { success: true, message: "Recebido. Vou te chamar no WhatsApp." };
}
