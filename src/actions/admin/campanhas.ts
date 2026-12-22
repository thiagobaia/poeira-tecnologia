"use server";

import type { CampanhaStatus, TipoAlvo, TipoDesconto } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { auth } from "@/lib/auth";
import { registrarCampanhaEvento } from "@/lib/campanhas";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export type AdminCampanhaState = {
  success: boolean;
  message: string;
  campanhaId?: string;
};

type AlvoInput = {
  tipoAlvo: TipoAlvo;
  alvoId: string;
  tipoDesconto: TipoDesconto;
  valorDesconto: number;
};

function parseAlvos(raw: string): AlvoInput[] | null {
  try {
    const data = JSON.parse(raw) as AlvoInput[];
    if (!Array.isArray(data) || data.length === 0) return null;
    for (const a of data) {
      if (!a.alvoId || !a.tipoAlvo || !a.tipoDesconto) return null;
      if (!Number.isFinite(a.valorDesconto) || a.valorDesconto < 0) return null;
      if (a.tipoDesconto === "PERCENTUAL" && a.valorDesconto > 100) return null;
    }
    return data;
  } catch {
    return null;
  }
}

async function atorId() {
  const session = await auth();
  return session?.user?.id ?? "admin";
}

export async function salvarCampanhaAdmin(
  _prev: AdminCampanhaState,
  formData: FormData,
): Promise<AdminCampanhaState> {
  await requireSuperAdminAction();

  const nome = String(formData.get("nome") ?? "").trim();
  const descricao = String(formData.get("descricao") ?? "").trim() || null;
  const inicioEm = new Date(String(formData.get("inicioEm") ?? ""));
  const fimEm = new Date(String(formData.get("fimEm") ?? ""));
  const publicarAprovada = String(formData.get("publicarAprovada") ?? "1") === "1";
  const alvos = parseAlvos(String(formData.get("alvos") ?? "[]"));

  if (!nome) return { success: false, message: "Informe o nome." };
  if (Number.isNaN(inicioEm.getTime()) || Number.isNaN(fimEm.getTime()) || fimEm <= inicioEm) {
    return { success: false, message: "Período inválido." };
  }
  if (!alvos) {
    return { success: false, message: "Adicione ao menos um alvo válido." };
  }

  const status: CampanhaStatus = publicarAprovada ? "APROVADA" : "RASCUNHO";
  const adminId = await atorId();

  const criada = await prisma.campanha.create({
    data: {
      nome,
      descricao,
      status,
      criadaPor: adminId,
      aprovadaPor: publicarAprovada ? adminId : null,
      inicioEm,
      fimEm,
      alvos: {
        create: alvos.map((a) => ({
          tipoAlvo: a.tipoAlvo,
          alvoId: a.alvoId,
          tipoDesconto: a.tipoDesconto,
          valorDesconto: a.valorDesconto,
        })),
      },
    },
  });

  await registrarCampanhaEvento({
    campanhaId: criada.id,
    tipo: publicarAprovada ? "APROVADA" : "CRIADA",
    atorId: adminId,
    dados: { status },
  });

  revalidatePath("/admin/campanhas");
  revalidatePath("/comercial/campanhas");
  revalidatePath("/precos");
  revalidatePath("/planos");

  return {
    success: true,
    message: publicarAprovada
      ? "Campanha criada e aprovada."
      : "Campanha salva como rascunho.",
    campanhaId: criada.id,
  };
}

export async function aprovarCampanha(
  campanhaId: string,
): Promise<AdminCampanhaState> {
  await requireSuperAdminAction();
  const adminId = await atorId();

  const campanha = await prisma.campanha.findUnique({ where: { id: campanhaId } });
  if (!campanha) return { success: false, message: "Campanha não encontrada." };
  if (campanha.status !== "EM_REVISAO" && campanha.status !== "RASCUNHO") {
    return { success: false, message: "Só é possível aprovar rascunho ou em revisão." };
  }

  await prisma.campanha.update({
    where: { id: campanhaId },
    data: {
      status: "APROVADA",
      aprovadaPor: adminId,
      motivoRevisao: null,
    },
  });

  await registrarCampanhaEvento({
    campanhaId,
    tipo: "APROVADA",
    atorId: adminId,
  });

  const criador = await prisma.profissionalPlataforma.findFirst({
    where: { id: campanha.criadaPor, ativo: true },
    select: { id: true },
  });
  if (criador) {
    const { criarNotificacaoProfissional } = await import(
      "@/lib/notificacoes-profissional"
    );
    await criarNotificacaoProfissional({
      profissionalId: criador.id,
      tipo: "CAMPANHA_APROVADA",
      titulo: "Campanha aprovada",
      mensagem: `A campanha "${campanha.nome}" foi aprovada e já pode aparecer em /precos.`,
    });
  }

  revalidatePath("/admin/campanhas");
  revalidatePath(`/admin/campanhas/${campanhaId}`);
  revalidatePath("/comercial/campanhas");
  revalidatePath("/precos");
  revalidatePath("/planos");

  return { success: true, message: "Campanha aprovada." };
}

export async function pedirRevisaoCampanha(
  campanhaId: string,
  motivo: string,
): Promise<AdminCampanhaState> {
  await requireSuperAdminAction();
  const adminId = await atorId();
  const motivoLimpo = motivo.trim();

  if (motivoLimpo.length < 5) {
    return { success: false, message: "Descreva o motivo da revisão (mín. 5 caracteres)." };
  }

  const campanha = await prisma.campanha.findUnique({ where: { id: campanhaId } });
  if (!campanha) return { success: false, message: "Campanha não encontrada." };
  if (campanha.status !== "EM_REVISAO") {
    return { success: false, message: "Só campanhas em revisão podem voltar ao Comercial." };
  }

  await prisma.campanha.update({
    where: { id: campanhaId },
    data: {
      status: "REVISAO_SOLICITADA",
      motivoRevisao: motivoLimpo,
    },
  });

  await registrarCampanhaEvento({
    campanhaId,
    tipo: "REVISAO_SOLICITADA",
    atorId: adminId,
    dados: { motivo: motivoLimpo },
  });

  const criador = await prisma.profissionalPlataforma.findFirst({
    where: { id: campanha.criadaPor, ativo: true },
    select: { id: true },
  });
  if (criador) {
    const { criarNotificacaoProfissional } = await import(
      "@/lib/notificacoes-profissional"
    );
    await criarNotificacaoProfissional({
      profissionalId: criador.id,
      tipo: "REVISAO_SOLICITADA",
      titulo: "Revisão solicitada",
      mensagem: `A campanha "${campanha.nome}" precisa de ajustes: ${motivoLimpo}`,
    });
  }

  revalidatePath("/admin/campanhas");
  revalidatePath(`/admin/campanhas/${campanhaId}`);
  revalidatePath("/comercial/campanhas");

  return { success: true, message: "Revisão solicitada ao Comercial." };
}

export async function cancelarCampanha(
  campanhaId: string,
): Promise<AdminCampanhaState> {
  await requireSuperAdminAction();
  const adminId = await atorId();

  const campanha = await prisma.campanha.findUnique({ where: { id: campanhaId } });
  if (!campanha) return { success: false, message: "Campanha não encontrada." };
  if (campanha.status === "CANCELADA") {
    return { success: false, message: "Já está cancelada." };
  }

  await prisma.campanha.update({
    where: { id: campanhaId },
    data: { status: "CANCELADA" },
  });

  await registrarCampanhaEvento({
    campanhaId,
    tipo: "CANCELADA",
    atorId: adminId,
  });

  revalidatePath("/admin/campanhas");
  revalidatePath(`/admin/campanhas/${campanhaId}`);
  revalidatePath("/comercial/campanhas");
  revalidatePath("/precos");
  revalidatePath("/planos");

  return { success: true, message: "Campanha cancelada." };
}
