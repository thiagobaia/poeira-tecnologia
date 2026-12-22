"use server";

import type { FerramentaActionState } from "@/actions/admin/ferramenta-action-state";
import { flattenFieldErrors } from "@/actions/admin/ferramenta-action-state";
import { Prisma } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import {
  FERRAMENTA_CAMPO_LABEL,
  ferramentaSchema,
  slugifyFerramenta,
} from "@/lib/validations/ferramenta";
import { revalidatePath } from "next/cache";

function mensagemCamposFaltando(
  fieldErrors: Record<string, string[]>,
): string {
  const partes = Object.entries(fieldErrors).map(([campo, msgs]) => {
    const label = FERRAMENTA_CAMPO_LABEL[campo] ?? campo;
    return `${label}: ${msgs[0]}`;
  });
  if (partes.length === 1) return partes[0];
  return `Campos incompletos. ${partes.join(" ")}`;
}

function parseFerramentaForm(formData: FormData) {
  const nome = String(formData.get("nome") ?? "");
  const slugRaw = String(formData.get("slug") ?? "").trim();
  return {
    nome,
    slug: slugRaw || slugifyFerramenta(nome),
    descricao: formData.get("descricao"),
    descricaoCurta: formData.get("descricaoCurta") ?? "",
    preco: formData.get("preco"),
    gratuita: formData.get("gratuita") ?? "false",
    ativa: formData.get("ativa") ?? "true",
    destaque: formData.get("destaque") ?? "false",
    imagemCapa: formData.get("imagemCapa") ?? "",
    tags: formData.get("tags") ?? "",
    inclui: formData.get("inclui") ?? "",
    requisitos: formData.get("requisitos") ?? "",
    categoria: formData.get("categoria") ?? "app",
    videoUrl: formData.get("videoUrl") ?? "",
    documentacao: formData.get("documentacao") ?? "",
    galeria: formData.get("galeria") ?? "",
    downloads: formData.get("downloads") ?? "",
    linkPublico: formData.get("linkPublico") ?? "",
    statusPublicacao: formData.get("statusPublicacao") ?? "ATIVO",
    badge: formData.get("badge") ?? "",
  };
}

export async function criarFerramenta(
  _prev: FerramentaActionState,
  formData: FormData,
): Promise<FerramentaActionState> {
  await requireSuperAdminAction();
  const parsed = ferramentaSchema.safeParse(parseFerramentaForm(formData));
  if (!parsed.success) {
    const fieldErrors = flattenFieldErrors(parsed.error.issues);
    return {
      success: false,
      message: mensagemCamposFaltando(fieldErrors),
      fieldErrors,
    };
  }

  try {
    const criada = await prisma.ferramenta.create({
      data: {
        nome: parsed.data.nome,
        slug: parsed.data.slug,
        descricao: parsed.data.descricao,
        descricaoCurta: parsed.data.descricaoCurta,
        preco: new Prisma.Decimal(parsed.data.preco),
        ativa: parsed.data.ativa,
        destaque: parsed.data.destaque,
        imagemCapa: parsed.data.imagemCapa,
        tags: parsed.data.tags,
        inclui: parsed.data.inclui,
        requisitos: parsed.data.requisitos,
        categoria: parsed.data.categoria,
        videoUrl: parsed.data.videoUrl,
        documentacao: parsed.data.documentacao,
        galeria: parsed.data.galeria,
        downloadsJson:
          parsed.data.downloads.length > 0
            ? (parsed.data.downloads as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        statusPublicacao: parsed.data.statusPublicacao,
        badge: parsed.data.badge,
        linkPublico: parsed.data.linkPublico,
      },
    });
    revalidatePath("/admin/ferramentas");
    revalidatePath("/ferramentas");
    revalidatePath(`/ferramentas/${parsed.data.slug}`);
    return {
      success: true,
      message: "Ferramenta criada.",
      ferramentaId: criada.id,
    };
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: string }).code)
        : "";
    if (code === "P2002") {
      return { success: false, message: "Este slug já está em uso." };
    }
    return { success: false, message: "Não foi possível criar a ferramenta." };
  }
}

export async function editarFerramenta(
  _prev: FerramentaActionState,
  formData: FormData,
): Promise<FerramentaActionState> {
  await requireSuperAdminAction();
  const id = String(formData.get("id") ?? "");
  if (!id) return { success: false, message: "Ferramenta inválida." };

  const parsed = ferramentaSchema.safeParse(parseFerramentaForm(formData));
  if (!parsed.success) {
    const fieldErrors = flattenFieldErrors(parsed.error.issues);
    return {
      success: false,
      message: mensagemCamposFaltando(fieldErrors),
      fieldErrors,
    };
  }

  try {
    await prisma.ferramenta.update({
      where: { id },
      data: {
        nome: parsed.data.nome,
        slug: parsed.data.slug,
        descricao: parsed.data.descricao,
        descricaoCurta: parsed.data.descricaoCurta,
        preco: new Prisma.Decimal(parsed.data.preco),
        ativa: parsed.data.ativa,
        destaque: parsed.data.destaque,
        imagemCapa: parsed.data.imagemCapa,
        tags: parsed.data.tags,
        inclui: parsed.data.inclui,
        requisitos: parsed.data.requisitos,
        categoria: parsed.data.categoria,
        videoUrl: parsed.data.videoUrl,
        documentacao: parsed.data.documentacao,
        galeria: parsed.data.galeria,
        downloadsJson:
          parsed.data.downloads.length > 0
            ? (parsed.data.downloads as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        statusPublicacao: parsed.data.statusPublicacao,
        badge: parsed.data.badge,
        linkPublico: parsed.data.linkPublico,
      },
    });
    revalidatePath("/admin/ferramentas");
    revalidatePath(`/admin/ferramentas/${id}`);
    revalidatePath("/ferramentas");
    revalidatePath(`/ferramentas/${parsed.data.slug}`);
    return { success: true, message: "Ferramenta atualizada.", ferramentaId: id };
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: string }).code)
        : "";
    if (code === "P2002") {
      return { success: false, message: "Este slug já está em uso." };
    }
    return { success: false, message: "Não foi possível salvar." };
  }
}

export async function alternarStatusFerramenta(id: string) {
  await requireSuperAdminAction();
  const atual = await prisma.ferramenta.findUnique({
    where: { id },
    select: { ativa: true },
  });
  if (!atual) return { success: false, message: "Ferramenta não encontrada." };
  await prisma.ferramenta.update({
    where: { id },
    data: { ativa: !atual.ativa },
  });
  revalidatePath("/admin/ferramentas");
  revalidatePath("/ferramentas");
  return {
    success: true,
    message: atual.ativa ? "Ferramenta desativada." : "Ferramenta ativada.",
  };
}
