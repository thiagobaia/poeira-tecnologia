import { requireSuperAdminAction } from "@/lib/auth-guards";
import { processarUploadGaleriaNicho } from "@/lib/galeria";
import { isNichoValue } from "@/lib/nicho";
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
    const segmentoRaw = String(formData.get("segmento") ?? "");
    if (!isNichoValue(segmentoRaw)) {
      return NextResponse.json(
        { success: false, message: "Segmento inválido." },
        { status: 400 },
      );
    }

    const files = formData
      .getAll("foto")
      .filter((item): item is File => item instanceof File && item.size > 0);

    const result = await processarUploadGaleriaNicho(segmentoRaw, files);

    if (result.success) {
      try {
        revalidatePath("/admin/configuracoes");
        revalidatePath("/app", "layout");
      } catch (error) {
        console.error("Falha ao revalidar galeria:", error);
      }
    }

    return NextResponse.json({
      ...result,
      segmento: segmentoRaw,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível enviar a foto.",
        fotos: [],
      },
      { status: 400 },
    );
  }
}
