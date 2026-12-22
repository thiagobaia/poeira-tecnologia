"use server";

import { notificarAdmin } from "@/lib/admin-notificacoes";
import { vincularAfiliadoDaContaLogada } from "@/lib/afiliado-cookie-sessao";
import { auth } from "@/lib/auth";
import { ipDaRequisicao } from "@/lib/legal";
import { enviadoRapidoDemais, limiteEstourado, temLinksDemais } from "@/lib/limite-taxa";
import { PRAZOS_PEDIDO } from "@/lib/pedidos-servico";
import { prisma } from "@/lib/prisma";
import { leadServicoSchema } from "@/lib/validations/servico-plataforma";

export type LeadServicoState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

function flattenFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = [];
    errors[key].push(issue.message);
  }
  return errors;
}

export async function enviarLeadServico(
  _prev: LeadServicoState,
  formData: FormData,
): Promise<LeadServicoState> {
  const RECEBIDO = "Recebemos seu pedido. A gente responde em breve.";
  // Robô: preencheu o campo invisível ou enviou rápido demais. Finge que deu certo.
  if (String(formData.get("site") ?? "") || enviadoRapidoDemais(formData.get("inicio"))) {
    return { success: true, message: RECEBIDO };
  }
  const ip = await ipDaRequisicao();
  if (limiteEstourado("lead-servico-ip", ip, 5, 60 * 60 * 1000)) {
    return {
      success: false,
      message: "Recebemos vários pedidos daqui. Tente de novo em uma hora ou chame no WhatsApp.",
    };
  }

  const parsed = leadServicoSchema.safeParse({
    servicoId: formData.get("servicoId") ?? "",
    nome: formData.get("nome"),
    email: formData.get("email"),
    telefone: formData.get("telefone") ?? "",
    mensagem: formData.get("mensagem"),
    prazo: formData.get("prazo") ?? "",
  });
  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: flattenFieldErrors(parsed.error.issues),
    };
  }

  if (temLinksDemais(parsed.data.mensagem)) {
    return {
      success: false,
      message: "Tire os links da mensagem e conte com suas palavras.",
      fieldErrors: { mensagem: ["Tire os links da mensagem."] },
    };
  }
  if (limiteEstourado("lead-servico-email", parsed.data.email, 3, 24 * 60 * 60 * 1000)) {
    return { success: true, message: RECEBIDO };
  }

  const servico = parsed.data.servicoId
    ? await prisma.servicoPlataforma.findFirst({
        where: { id: parsed.data.servicoId, ativo: true },
        select: { id: true, nome: true },
      })
    : null;
  if (parsed.data.servicoId && !servico) {
    return { success: false, message: "Serviço não encontrado." };
  }

  // Pedido feito logado (Central) fica ligado à conta: aparece em "Seus pedidos".
  const session = await auth();
  const prazo = parsed.data.prazo && (PRAZOS_PEDIDO as readonly string[]).includes(parsed.data.prazo) ? parsed.data.prazo : null;
  await prisma.leadServico.create({
    data: {
      accountId: session?.user?.accountId ?? null,
      prazo,
      servicoId: servico?.id ?? null,
      nome: parsed.data.nome,
      email: parsed.data.email,
      telefone: parsed.data.telefone,
      mensagem: parsed.data.mensagem,
    },
  });
  // Quem chegou por link de afiliado e está logado fica vinculado ao afiliado.
  await vincularAfiliadoDaContaLogada(session?.user?.accountId).catch(() => {});
  await notificarAdmin({
    tipo: "CONTRATO_SERVICO",
    titulo: servico
      ? `Orçamento de ${servico.nome}: ${parsed.data.nome}`
      : `Pedido de orçamento: ${parsed.data.nome}`,
    // Sem tela de pedidos no admin: o aviso leva o contato junto.
    descricao: [parsed.data.telefone, parsed.data.email, prazo && `Prazo: ${prazo}`].filter(Boolean).join(" · "),
    url: "/admin#atividade",
  });
  return { success: true, message: RECEBIDO };
}
