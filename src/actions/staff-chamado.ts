"use server";

import { auth } from "@/lib/auth";
import { podeAbrirParaArea } from "@/lib/chamado-areas";
import { prisma } from "@/lib/prisma";
import type {
  CargoPlataforma,
  ChamadoAreaDestino,
  Prisma,
} from "@/generated/prisma/client";
import { revalidatePath } from "next/cache";

type Resultado =
  | { success: true; message: string; chamadoId: string }
  | { success: false; message: string };

/**
 * Abre chamado interno staff→staff.
 * Não pode abrir para a própria área; Admin é destino válido.
 */
export async function abrirChamadoStaff(input: {
  titulo: string;
  descricao: string;
  areaDestino: ChamadoAreaDestino;
  contexto?: Record<string, unknown>;
  /** Base path para revalidate (ex: /comercial/suporte). */
  revalidateBase?: string;
}): Promise<Resultado> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, message: "Sessão expirada." };
  }

  const titulo = input.titulo?.trim();
  const descricao = input.descricao?.trim();

  if (!titulo || titulo.length < 4) {
    return {
      success: false,
      message: "O título precisa ter pelo menos 4 caracteres.",
    };
  }
  if (!descricao || descricao.length < 10) {
    return {
      success: false,
      message: "A descrição precisa ter pelo menos 10 caracteres.",
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, nome: true, email: true, role: true },
  });

  if (!user) {
    return { success: false, message: "Usuário não encontrado." };
  }

  const profissional = await prisma.profissionalPlataforma.findFirst({
    where: { userId: user.id, ativo: true },
    select: { cargo: true },
  });

  const cargo: CargoPlataforma =
    user.role === "SUPER_ADMIN"
      ? "ADMIN"
      : (profissional?.cargo ?? "SUPORTE");

  if (!podeAbrirParaArea(cargo, input.areaDestino)) {
    return {
      success: false,
      message: "Você não pode abrir chamado para a sua própria área.",
    };
  }

  const contextoSanitizado: Record<string, unknown> = {
    origem: "painel-staff",
    cargo,
    ...(input.contexto ?? {}),
    criadoEm: new Date().toISOString(),
  };

  const chamado = await prisma.chamado.create({
    data: {
      accountId: null,
      titulo,
      descricao,
      status: "ABERTO",
      prioridade: "NORMAL",
      areaDestino: input.areaDestino,
      abertoPor: user.nome,
      emailCliente: user.email,
      abertoPorUserId: user.id,
      contexto: contextoSanitizado as Prisma.InputJsonValue,
    },
  });

  const contextoTexto = Object.entries(contextoSanitizado)
    .map(([k, v]) => `• ${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join("\n");

  await prisma.chamadoMensagem.create({
    data: {
      chamadoId: chamado.id,
      autorTipo: "SISTEMA",
      autorNome: "Sistema",
      conteudo: `Chamado interno aberto por ${user.nome} (${cargo}).\n\nContexto automático:\n${contextoTexto}\n\n---\n\n${descricao}`,
    },
  });

  try {
    const { notificarAreaChamado } = await import("@/lib/notificacoes-chamado");
    await notificarAreaChamado({
      areaDestino: input.areaDestino,
      chamadoId: chamado.id,
      titulo,
      origem: user.nome,
    });
  } catch (e) {
    console.error("[staff-chamado] notificação falhou", e);
  }

  revalidatePath(input.revalidateBase ?? "/comercial/suporte");
  revalidatePath("/atendimento");
  revalidatePath("/admin/chamados");

  return {
    success: true,
    message: "Chamado aberto com sucesso.",
    chamadoId: chamado.id,
  };
}
