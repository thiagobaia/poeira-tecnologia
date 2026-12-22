import { requireSuperAdminAction } from "@/lib/auth-guards";
import { saveUploadedFile, saveUploadedImage } from "@/lib/uploads";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const tipo = String(formData.get("tipo") ?? "capa");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Arquivo não enviado." }, { status: 400 });
  }

  try {
    const path =
      tipo === "arquivo"
        ? await saveUploadedFile(file, "ferramentas/arquivos", "arquivo")
        : await saveUploadedImage(file, "ferramentas", "capa", { maxWidth: 800 });
    return NextResponse.json({ path });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha no upload.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
