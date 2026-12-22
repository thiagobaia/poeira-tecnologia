import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import {
  buildUploadPublicUrl,
  detectImageMimeFromMagicBytes,
  isUploadPathForSubdir,
  removeUploadedImage,
  resolveUploadDiskPath,
} from "@/lib/uploads";
import {
  PROFILE_PHOTO_EMPTY_ERROR,
  PROFILE_PHOTO_GENERIC_ERROR,
  PROFILE_PHOTO_SIZE_ERROR,
  PROFILE_PHOTO_TYPE_ERROR,
  validateProfilePhotoFile,
} from "@/lib/user-profile-client";
import {
  parsePerfilUsuarioFormData,
  perfilUsuarioSchema,
} from "@/lib/validations/conta";
import { revalidatePath } from "next/cache";

export {
  ALLOWED_PROFILE_PHOTO_TYPES,
  MAX_PROFILE_PHOTO_SIZE,
  PROFILE_PHOTO_EMPTY_ERROR,
  PROFILE_PHOTO_FILENAME_HEADER,
  PROFILE_PHOTO_GENERIC_ERROR,
  PROFILE_PHOTO_HELPER_TEXT,
  PROFILE_PHOTO_MIME_HEADER,
  PROFILE_PHOTO_SIZE_ERROR,
  PROFILE_PHOTO_TYPE_ERROR,
  PROFILE_PHOTO_UPLOAD_URL,
  validateProfilePhotoFile,
} from "@/lib/user-profile-client";

export const USER_PROFILE_UPLOAD_SUBDIR = "user-profile";

export type UpdateUserProfileResult = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
  fotoPerfil?: string | null;
};

/**
 * Atualiza dados textuais do perfil (nome, sobrenome, telefone).
 * Não processa arquivo — foto vai por `updateUserProfilePhoto`.
 */
export async function updateUserProfile(
  userId: string,
  formData: FormData,
): Promise<UpdateUserProfileResult> {
  const parsed = perfilUsuarioSchema.safeParse(
    parsePerfilUsuarioFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do perfil.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const usuarioAtual = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!usuarioAtual) {
      return { success: false, message: "Usuário não encontrado." };
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        nome: data.nome,
        sobrenome: data.sobrenome,
        telefone: data.telefone,
      },
    });

    return {
      success: true,
      message: "Perfil atualizado com sucesso!",
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível salvar o perfil. Tente novamente.";

    return { success: false, message };
  }
}

/**
 * Salva a foto no disco no mesmo estilo do upload de produtos do nicho.
 * Retorna a URL pública `/api/uploads/user-profile/...`.
 */
async function saveProfilePhotoToDisk(
  file: File,
  mimeType: string,
): Promise<string> {
  const uploadDir = path.join(
    process.cwd(),
    "public",
    "uploads",
    USER_PROFILE_UPLOAD_SUBDIR,
  );
  await mkdir(uploadDir, { recursive: true });

  const extension =
    mimeType === "image/png"
      ? "png"
      : mimeType === "image/webp"
        ? "webp"
        : "jpg";
  const filename = `foto-perfil-${randomUUID()}.${extension}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (buffer.byteLength <= 0) {
    throw new Error(PROFILE_PHOTO_EMPTY_ERROR);
  }

  const detected = detectImageMimeFromMagicBytes(buffer);
  if (detected !== mimeType) {
    throw new Error(PROFILE_PHOTO_TYPE_ERROR);
  }

  await writeFile(path.join(uploadDir, filename), buffer);

  return buildUploadPublicUrl(`${USER_PROFILE_UPLOAD_SUBDIR}/${filename}`);
}

/**
 * Upload seguro da foto de perfil do usuário autenticado.
 * Sequência: validar → salvar → atualizar banco → remover antiga.
 * Fonte única: User.fotoPerfil (painel cliente + nicho).
 */
export async function updateUserProfilePhoto(
  userId: string,
  file: File,
): Promise<UpdateUserProfileResult> {
  const validation = validateProfilePhotoFile(file);
  if (!validation.ok) {
    return { success: false, message: validation.message };
  }

  let novaFotoSalva: string | null = null;

  try {
    const usuarioAtual = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fotoPerfil: true },
    });

    if (!usuarioAtual) {
      return { success: false, message: "Usuário não encontrado." };
    }

    const novaFoto = await saveProfilePhotoToDisk(file, validation.mimeType);
    novaFotoSalva = novaFoto;

    // Confirma que o path resolve para o disco (mesma pasta do write).
    const diskPath = resolveUploadDiskPath(novaFoto);
    if (!diskPath) {
      await removeUploadedImage(novaFoto, USER_PROFILE_UPLOAD_SUBDIR);
      novaFotoSalva = null;
      return { success: false, message: PROFILE_PHOTO_GENERIC_ERROR };
    }

    await prisma.user.update({
      where: { id: userId },
      data: { fotoPerfil: novaFoto },
    });
    novaFotoSalva = null;

    if (
      usuarioAtual.fotoPerfil &&
      usuarioAtual.fotoPerfil !== novaFoto &&
      isUploadPathForSubdir(usuarioAtual.fotoPerfil, USER_PROFILE_UPLOAD_SUBDIR)
    ) {
      await removeUploadedImage(
        usuarioAtual.fotoPerfil,
        USER_PROFILE_UPLOAD_SUBDIR,
      );
    }

    return {
      success: true,
      message: "Foto atualizada com sucesso!",
      fotoPerfil: novaFoto,
    };
  } catch (error) {
    if (novaFotoSalva) {
      await removeUploadedImage(novaFotoSalva, USER_PROFILE_UPLOAD_SUBDIR);
    }

    console.error("[updateUserProfilePhoto]", error);

    if (error instanceof Error) {
      if (
        error.message === PROFILE_PHOTO_SIZE_ERROR ||
        error.message === PROFILE_PHOTO_TYPE_ERROR ||
        error.message === PROFILE_PHOTO_EMPTY_ERROR ||
        error.message === PROFILE_PHOTO_GENERIC_ERROR
      ) {
        return { success: false, message: error.message };
      }
    }

    return { success: false, message: PROFILE_PHOTO_GENERIC_ERROR };
  }
}

/** Remove a foto de perfil, preservando o restante dos dados. */
export async function removeUserProfilePhoto(
  userId: string,
): Promise<UpdateUserProfileResult> {
  try {
    const usuarioAtual = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fotoPerfil: true },
    });

    if (!usuarioAtual) {
      return { success: false, message: "Usuário não encontrado." };
    }

    if (!usuarioAtual.fotoPerfil) {
      return {
        success: true,
        message: "Foto removida com sucesso!",
        fotoPerfil: null,
      };
    }

    const fotoAnterior = usuarioAtual.fotoPerfil;

    await prisma.user.update({
      where: { id: userId },
      data: { fotoPerfil: null },
    });

    await removeUploadedImage(fotoAnterior, USER_PROFILE_UPLOAD_SUBDIR);

    return {
      success: true,
      message: "Foto removida com sucesso!",
      fotoPerfil: null,
    };
  } catch (error) {
    console.error("[removeUserProfilePhoto]", error);
    return { success: false, message: PROFILE_PHOTO_GENERIC_ERROR };
  }
}

/** Invalida dashboard e layouts do painel do nicho da mesma conta. */
export async function revalidateUserProfileViews(accountId: string | null) {
  revalidatePath("/dashboard", "page");
  revalidatePath("/dashboard", "layout");

  if (!accountId) return;

  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: {
      subdominios: { select: { slug: true } },
      unidades: {
        select: { subdominio: { select: { slug: true } } },
      },
    },
  });

  if (!account) return;

  const slugs = new Set<string>();
  for (const sub of account.subdominios) {
    if (sub.slug) slugs.add(sub.slug);
  }
  for (const unidade of account.unidades) {
    const slug = unidade.subdominio?.slug;
    if (slug) slugs.add(slug);
  }

  for (const slug of slugs) {
    revalidatePath(getTenantAppPath(slug, "/configuracoes"));
    revalidatePath(getTenantAppPath(slug, ""), "layout");
  }
}
