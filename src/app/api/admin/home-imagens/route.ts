import { requireSuperAdminAction } from "@/lib/auth-guards";
import {
  HOME_SECAO_MAX_IMAGENS,
  HOME_UPLOAD_SUBDIR,
  isHomeSecaoId,
} from "@/lib/home-secao-imagens";
import { listarHomeSecaoImagensAdmin } from "@/lib/home-secao-imagens-server";
import { prisma } from "@/lib/prisma";
import { saveUploadedImage } from "@/lib/uploads";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json(
      { success: false, message: "Não autorizado." },
      { status: 401 },
    );
  }

  try {
    const formData = await request.formData();
    const secaoRaw = String(formData.get("secao") ?? "");
    if (!isHomeSecaoId(secaoRaw)) {
      return NextResponse.json(
        { success: false, message: "Seção inválida." },
        { status: 400 },
      );
    }

    const files = formData
      .getAll("imagem")
      .filter((item): item is File => item instanceof File && item.size > 0);

    if (files.length === 0) {
      return NextResponse.json(
        { success: false, message: "Selecione ao menos uma imagem." },
        { status: 400 },
      );
    }

    const atuais = await prisma.homeSecaoImagem.count({
      where: { secao: secaoRaw, ativa: true },
    });
    const restantes = HOME_SECAO_MAX_IMAGENS - atuais;
    if (restantes <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Limite de ${HOME_SECAO_MAX_IMAGENS} imagens nesta seção.`,
        },
        { status: 400 },
      );
    }

    const paraSalvar = files.slice(0, restantes);
    const maxOrdem = await prisma.homeSecaoImagem.aggregate({
      where: { secao: secaoRaw },
      _max: { ordem: true },
    });
    let ordem = (maxOrdem._max.ordem ?? -1) + 1;

    for (const file of paraSalvar) {
      const url = await saveUploadedImage(
        file,
        HOME_UPLOAD_SUBDIR,
        secaoRaw,
      );
      await prisma.homeSecaoImagem.create({
        data: {
          secao: secaoRaw,
          url,
          ordem,
          ativa: true,
        },
      });
      ordem += 1;
    }

    try {
      revalidatePath("/admin/configuracoes");
      revalidatePath("/");
      revalidatePath("/planos");
    } catch (error) {
      console.error("Falha ao revalidar imagens da home:", error);
    }

    const imagens = (await listarHomeSecaoImagensAdmin())[secaoRaw];

    return NextResponse.json({
      success: true,
      message:
        paraSalvar.length === 1
          ? "Imagem adicionada."
          : `${paraSalvar.length} imagens adicionadas.`,
      secao: secaoRaw,
      imagens,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível enviar a imagem.",
      },
      { status: 400 },
    );
  }
}
