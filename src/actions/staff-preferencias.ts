"use server";

import { auth } from "@/lib/auth";
import {
  parsePreferenciasComercial,
  type DensidadePainel,
} from "@/lib/comercial-preferencias";
import { isTemaPanel, type TemaPanel } from "@/lib/panel-theme";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

type Resultado = { success: boolean; message: string };

/**
 * Salva o tema do painel do usuário logado (staff Poeira Tecnologia).
 * Compartilhada pelo header (toggle rápido) e pela aba Aparência.
 * Aplica no `User.temaPanel` (fonte da verdade) e revalida os painéis staff.
 */
export async function alternarTemaPanelStaff(
  tema: TemaPanel,
): Promise<Resultado> {
  if (!isTemaPanel(tema)) {
    return { success: false, message: "Tema inválido." };
  }

  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, message: "Sessão expirada." };
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        temaPanel: tema,
        temaEscuro: tema === "escuro",
      },
    });

    revalidatePath("/admin", "layout");
    revalidatePath("/admin/configuracoes");
    revalidatePath("/comercial", "layout");
    revalidatePath("/financeiro", "layout");
    revalidatePath("/marketing", "layout");
    revalidatePath("/tecnico", "layout");
    revalidatePath("/gestao", "layout");
    revalidatePath("/atendimento", "layout");

    return { success: true, message: "" };
  } catch {
    return {
      success: false,
      message: "Não foi possível salvar o tema.",
    };
  }
}

/**
 * Salva a densidade do painel para o profissional Poeira Tecnologia logado.
 * Fica em `ProfissionalPlataforma.preferencias.densidade`.
 */
export async function salvarDensidadePainelStaff(
  densidade: DensidadePainel,
): Promise<Resultado> {
  const validos: DensidadePainel[] = ["compacto", "confortavel", "espacoso"];
  if (!validos.includes(densidade)) {
    return { success: false, message: "Densidade inválida." };
  }

  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, message: "Sessão expirada." };
  }

  try {
    const profissional = await prisma.profissionalPlataforma.findFirst({
      where: { userId: session.user.id, ativo: true },
      select: { id: true, preferencias: true },
    });

    if (!profissional) {
      return {
        success: false,
        message: "Preferências disponíveis só para profissionais Poeira Tecnologia.",
      };
    }

    const atuais = parsePreferenciasComercial(profissional.preferencias);
    await prisma.profissionalPlataforma.update({
      where: { id: profissional.id },
      data: { preferencias: { ...atuais, densidade } },
    });

    revalidatePath("/comercial", "layout");
    revalidatePath("/comercial/configuracoes");

    return { success: true, message: "" };
  } catch {
    return {
      success: false,
      message: "Não foi possível salvar a densidade.",
    };
  }
}
