"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import {
  revalidarArtigos,
  salvarArtigoComo,
  type SalvarArtigoInput,
  type SalvarArtigoResult,
} from "@/lib/artigos-salvar";
import { prisma } from "@/lib/prisma";
import { removeUploadedImage } from "@/lib/uploads";

export type { SalvarArtigoInput, SalvarArtigoResult } from "@/lib/artigos-salvar";

export async function salvarArtigo(
  input: SalvarArtigoInput,
): Promise<SalvarArtigoResult> {
  const session = await requireSuperAdminAction();
  const autorId = session.user.id;
  if (!autorId) return { success: false, message: "Sessão inválida." };
  return salvarArtigoComo(input, autorId);
}

export async function excluirArtigo(
  id: string,
): Promise<{ success: boolean; message: string }> {
  await requireSuperAdminAction();

  const artigo = await prisma.artigo.findUnique({
    where: { id },
    select: { slug: true, imagemCapa: true },
  });
  if (!artigo) return { success: false, message: "Artigo não encontrado." };

  await prisma.artigo.delete({ where: { id } });
  await removeUploadedImage(artigo.imagemCapa, "artigos");
  revalidarArtigos(artigo.slug);

  return { success: true, message: "Artigo excluído." };
}
