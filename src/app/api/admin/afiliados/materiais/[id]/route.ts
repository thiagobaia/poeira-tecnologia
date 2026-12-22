import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { isUploadPathForSubdir, removeUploadedImage } from "@/lib/uploads";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { id } = await params;
  const body = (await request.json()) as { ativo?: boolean; ordem?: number };
  const atual = await prisma.afiliadoMaterial.findUnique({ where: { id } });
  if (!atual) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404 });
  }

  await prisma.afiliadoMaterial.update({
    where: { id },
    data: {
      ativo: typeof body.ativo === "boolean" ? body.ativo : atual.ativo,
      ordem: Number.isInteger(body.ordem) ? body.ordem : atual.ordem,
    },
  });
  revalidatePath("/admin/afiliados/materiais");
  revalidatePath("/afiliados/painel");
  return NextResponse.json({ message: "Material atualizado." });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { id } = await params;
  const atual = await prisma.afiliadoMaterial.findUnique({ where: { id } });
  if (!atual) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404 });
  }

  if (isUploadPathForSubdir(atual.url, "afiliados/materiais")) {
    await removeUploadedImage(atual.url, "afiliados/materiais");
  }

  await prisma.afiliadoMaterial.delete({ where: { id } });
  revalidatePath("/admin/afiliados/materiais");
  revalidatePath("/afiliados/painel");
  return NextResponse.json({ message: "Material excluído." });
}
