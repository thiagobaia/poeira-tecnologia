"use server";

import type { CampanhaStatus, TipoAlvo, TipoDesconto } from "@/generated/prisma/client";
import {
  campanhaEditavel,
  registrarCampanhaEvento,
  requireComercialOuAdmin,
} from "@/lib/campanhas";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export type CampanhaActionState = {
  success: boolean;
  message: string;
  campanhaId?: string;
};

export type AlvoInput = {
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

function parseDatas(inicioRaw: string, fimRaw: string) {
  const inicioEm = new Date(inicioRaw);
  const fimEm = new Date(fimRaw);
  if (Number.isNaN(inicioEm.getTime()) || Number.isNaN(fimEm.getTime())) {
    return null;
  }
  if (fimEm <= inicioEm) return null;
  return { inicioEm, fimEm };
}

async function podeVerCampanha(
  campanha: { criadaPor: string; status: CampanhaStatus },
  sessao: Awaited<ReturnType<typeof requireComercialOuAdmin>>,
) {
  if (sessao.isSuperAdmin) return true;
  if (campanha.criadaPor === sessao.profissionalId) return true;
  if (campanha.status === "APROVADA") return true;
  return false;
}

export async function salvarCampanhaComercial(
  _prev: CampanhaActionState,
  formData: FormData,
): Promise<CampanhaActionState> {
  const sessao = await requireComercialOuAdmin();

  const id = String(formData.get("id") ?? "").trim() || null;
  const nome = String(formData.get("nome") ?? "").trim();
  const descricao = String(formData.get("descricao") ?? "").trim() || null;
  const inicioRaw = String(formData.get("inicioEm") ?? "");
  const fimRaw = String(formData.get("fimEm") ?? "");
  const alvosRaw = String(formData.get("alvos") ?? "[]");
  const enviar = String(formData.get("enviar") ?? "") === "1";

  if (!nome) {
    return { success: false, message: "Informe o nome da campanha." };
  }

  const datas = parseDatas(inicioRaw, fimRaw);
  if (!datas) {
    return {
      success: false,
      message: "Período inválido. O fim deve ser depois do início.",
    };
  }

  const alvos = parseAlvos(alvosRaw);
  if (!alvos) {
    return {
      success: false,
      message: "Adicione ao menos um plano ou pacote com desconto válido.",
    };
  }

  const statusDestino: CampanhaStatus = enviar ? "EM_REVISAO" : "RASCUNHO";

  if (id) {
    const existente = await prisma.campanha.findUnique({ where: { id } });
    if (!existente) {
      return { success: false, message: "Campanha não encontrada." };
    }
    if (!(await podeVerCampanha(existente, sessao))) {
      return { success: false, message: "Sem permissão." };
    }
    if (!campanhaEditavel(existente.status)) {
      return {
        success: false,
        message:
          "Campanha aprovada ou cancelada não pode ser editada. Cancele e crie outra.",
      };
    }
    if (
      !sessao.isSuperAdmin &&
      existente.criadaPor !== sessao.profissionalId
    ) {
      return { success: false, message: "Só o criador pode editar." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.campanhaAlvo.deleteMany({ where: { campanhaId: id } });
      await tx.campanha.update({
        where: { id },
        data: {
          nome,
          descricao,
          inicioEm: datas.inicioEm,
          fimEm: datas.fimEm,
          status: statusDestino,
          motivoRevisao:
            statusDestino === "EM_REVISAO" ? null : existente.motivoRevisao,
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
    });

    await registrarCampanhaEvento({
      campanhaId: id,
      tipo: enviar ? "ENVIADA_REVISAO" : "EDITADA",
      atorId: sessao.profissionalId,
      dados: { status: statusDestino },
    });

    revalidatePath("/comercial");
    revalidatePath("/comercial/campanhas");
    revalidatePath(`/comercial/campanhas/${id}/editar`);

    return {
      success: true,
      message: enviar
        ? "Campanha enviada para aprovação."
        : "Rascunho salvo.",
      campanhaId: id,
    };
  }

  // Rate limit: máx. 20 criações por profissional por dia (UTC).
  const inicioDia = new Date();
  inicioDia.setUTCHours(0, 0, 0, 0);
  const criadasHoje = await prisma.campanha.count({
    where: {
      criadaPor: sessao.profissionalId,
      criadaEm: { gte: inicioDia },
    },
  });
  if (criadasHoje >= 20) {
    return {
      success: false,
      message:
        "Limite diário de 20 campanhas atingido. Tente novamente amanhã.",
    };
  }

  const criada = await prisma.campanha.create({
    data: {
      nome,
      descricao,
      status: statusDestino,
      criadaPor: sessao.profissionalId,
      inicioEm: datas.inicioEm,
      fimEm: datas.fimEm,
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
    tipo: enviar ? "ENVIADA_REVISAO" : "CRIADA",
    atorId: sessao.profissionalId,
    dados: { status: statusDestino },
  });

  revalidatePath("/comercial");
  revalidatePath("/comercial/campanhas");

  return {
    success: true,
    message: enviar
      ? "Campanha enviada para aprovação."
      : "Rascunho salvo.",
    campanhaId: criada.id,
  };
}
