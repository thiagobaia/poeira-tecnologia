import { requireSuperAdminAction } from "@/lib/auth-guards";
import { saveUploadedImage } from "@/lib/uploads";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** Upload de imagem de capa / inline dos artigos (convertida para WebP). */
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
    const file = formData.get("imagem");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { success: false, message: "Selecione uma imagem." },
        { status: 400 },
      );
    }

    const url = await saveUploadedImage(file, "artigos", "artigo", {
      maxWidth: 1600,
    });

    return NextResponse.json({ success: true, url });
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
