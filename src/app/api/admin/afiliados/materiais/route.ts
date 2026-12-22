import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { saveUploadedFile, saveUploadedImage } from "@/lib/uploads";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TIPOS = new Set(["IMAGEM", "TEXTO", "LINK", "ARQUIVO"]);

function revalidate() {
  revalidatePath("/admin/afiliados/materiais");
  revalidatePath("/afiliados/painel");
}

export async function GET() {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const materiais = await prisma.afiliadoMaterial.findMany({
    orderBy: [{ ordem: "asc" }, { criadoEm: "desc" }],
  });
  return NextResponse.json({ materiais });
}

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const formData = await request.formData();
  const titulo = String(formData.get("titulo") ?? "").trim();
  const descricao = String(formData.get("descricao") ?? "").trim() || null;
  const tipo = String(formData.get("tipo") ?? "LINK").trim().toUpperCase();
  const texto = String(formData.get("texto") ?? "").trim() || null;
  const linkExterno = String(formData.get("url") ?? "").trim() || null;
  const ordem = Number(formData.get("ordem") ?? 0);
  const file = formData.get("file");

  if (!titulo) {
    return NextResponse.json({ error: "Informe o título." }, { status: 400 });
  }
  if (!TIPOS.has(tipo)) {
    return NextResponse.json({ error: "Tipo inválido." }, { status: 400 });
  }

  let url = linkExterno;
  if (file instanceof File && file.size > 0) {
    try {
      url =
        tipo === "IMAGEM"
          ? await saveUploadedImage(file, "afiliados/materiais", "material")
          : await saveUploadedFile(file, "afiliados/materiais", "material");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha no upload.";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  if (tipo === "TEXTO" && !texto) {
    return NextResponse.json({ error: "Informe o texto pronto." }, { status: 400 });
  }
  if (tipo !== "TEXTO" && !url) {
    return NextResponse.json(
      { error: "Envie um arquivo ou informe o link." },
      { status: 400 },
    );
  }

  const material = await prisma.afiliadoMaterial.create({
    data: {
      titulo,
      descricao,
      tipo,
      texto,
      url,
      ordem: Number.isInteger(ordem) ? ordem : 0,
    },
  });
  revalidate();
  return NextResponse.json({ material, message: "Material publicado." });
}
