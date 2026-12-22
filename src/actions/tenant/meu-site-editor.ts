"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { revalidateTenantPublicPaths } from "@/lib/revalidate-unidade";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { getUnidadeIdForCreate } from "@/lib/unidade-scope";
import {
  buildUploadPublicUrl,
  detectImageMimeFromMagicBytes,
} from "@/lib/uploads";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import sharp from "sharp";

const UPLOAD_SUBDIR = "tenant-site";
/** Largura final das fotos do site (capa e "Nosso trabalho"). */
const LARGURA_FINAL = 1920;
/** Logo não precisa de mais que isso. */
const LARGURA_LOGO = 600;
/** Abaixo disso a foto é aceita, mas com aviso. */
const LARGURA_MINIMA_RECOMENDADA = 800;
const TAMANHO_MAXIMO = 15 * 1024 * 1024;
const TIPOS_ACEITOS = new Set(["image/jpeg", "image/png", "image/webp"]);

export type FotoEnviada =
  | { success: true; url: string; largura: number; pequena: boolean }
  | { success: false; message: string };

/**
 * Foto do Meu Site (capa, logo ou "Nosso trabalho"): aceita qualquer tamanho,
 * redimensiona pra 1920px de largura (600px na logo) e comprime em WebP.
 * O recorte na proporção da seção já vem feito do navegador.
 */
export async function enviarFotoMeuSite(
  tenantSlug: string,
  formData: FormData,
): Promise<FotoEnviada> {
  await requireTenantUserAction(tenantSlug);
  const arquivo = formData.get("foto");
  const tipo = formData.get("tipo") === "logo" ? "logo" : "foto";
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { success: false, message: "Escolha uma foto." };
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    return { success: false, message: "Foto muito grande. O limite é 15 MB." };
  }

  const original = Buffer.from(await arquivo.arrayBuffer());
  const mime = detectImageMimeFromMagicBytes(original);
  if (!mime || !TIPOS_ACEITOS.has(mime)) {
    return { success: false, message: "Formato não suportado. Use JPG, PNG ou WebP." };
  }

  try {
    const meta = await sharp(original).rotate().metadata();
    const larguraOriginal = meta.autoOrient?.width ?? meta.width ?? 0;
    // Foto sem fundo (PNG/WebP transparente): corta a sobra vazia e guarda como recorte.
    const recorte = tipo === "foto" && Boolean(meta.hasAlpha) && !(await sharp(original).stats()).isOpaque;
    const base = recorte ? await sharp(original).rotate().trim({ threshold: 1 }).png().toBuffer() : original;
    const buffer = await sharp(base)
      .rotate()
      .resize({
        width: tipo === "logo" ? LARGURA_LOGO : LARGURA_FINAL,
        withoutEnlargement: true,
      })
      .webp({ quality: tipo === "logo" ? 90 : 80 })
      .toBuffer();

    const pasta = path.join(process.cwd(), "public", "uploads", UPLOAD_SUBDIR);
    await mkdir(pasta, { recursive: true });
    const nome = `${tipo === "logo" ? "logo" : recorte ? "recorte" : "fotoCapa"}-${randomUUID()}.webp`;
    await writeFile(path.join(pasta, nome), buffer);

    // O aviso olha a foto original (antes do recorte), quando o navegador informa.
    const larguraInformada = Number(formData.get("larguraOriginal"));
    const larguraReferencia =
      Number.isFinite(larguraInformada) && larguraInformada > 0
        ? larguraInformada
        : larguraOriginal;
    return {
      success: true,
      url: buildUploadPublicUrl(`${UPLOAD_SUBDIR}/${nome}`),
      largura: larguraOriginal,
      pequena: tipo !== "logo" && larguraReferencia < LARGURA_MINIMA_RECOMENDADA,
    };
  } catch {
    return { success: false, message: "Não deu pra ler essa foto. Tente outra." };
  }
}

/** Nome do negócio (topo do site): salva na unidade ativa. */
export async function salvarNomeNegocio(
  tenantSlug: string,
  nome: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const limpo = nome.trim().replace(/\s+/g, " ");
  if (limpo.length < 2 || limpo.length > 80) {
    return { success: false, message: "O nome precisa ter entre 2 e 80 letras." };
  }
  const unidadeId = await getUnidadeIdForCreate(account.id);
  if (!unidadeId) return { success: false, message: "Nenhuma unidade selecionada." };

  await prisma.unidade.update({ where: { id: unidadeId }, data: { nome: limpo } });
  revalidateTenantPublicPaths(tenantSlug);
  revalidatePath(getTenantAppPath(tenantSlug, "/meu-site"));
  return { success: true, message: "Nome salvo." };
}
