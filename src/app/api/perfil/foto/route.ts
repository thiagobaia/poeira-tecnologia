import { auth } from "@/lib/auth";
import {
  PROFILE_PHOTO_EMPTY_ERROR,
  PROFILE_PHOTO_GENERIC_ERROR,
  PROFILE_PHOTO_FILENAME_HEADER,
  PROFILE_PHOTO_MIME_HEADER,
  removeUserProfilePhoto,
  revalidateUserProfileViews,
  updateUserProfilePhoto,
  validateProfilePhotoFile,
} from "@/lib/user-profile";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type FotoResponseBody = {
  message?: string;
  error?: string;
  fotoPerfil?: string | null;
};

function jsonError(error: string, status: number) {
  return NextResponse.json({ error } satisfies FotoResponseBody, { status });
}

function decodeHeaderFilename(raw: string | null): string {
  if (!raw) return "foto.jpg";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Upload de foto de perfil via HTTP (não Server Action).
 *
 * Body = bytes crus do arquivo (não multipart/FormData).
 * Motivo: com proxy/Next o multipart frequentemente chega sem boundary
 * (`Failed to parse body as FormData` / `no boundary found`).
 *
 * Headers:
 * - Content-Type ou x-plataforma-mime: image/jpeg|png|webp
 * - x-plataforma-filename: nome original (URL-encoded)
 *
 * Identidade sempre pela sessão — nunca confia em accountId do body.
 * Mesmo User.fotoPerfil para painel do cliente e painel do nicho.
 */
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return jsonError("Não autorizado.", 401);
    }

    const buffer = Buffer.from(await request.arrayBuffer());

    if (buffer.byteLength <= 0) {
      return jsonError(PROFILE_PHOTO_EMPTY_ERROR, 400);
    }

    const filename = decodeHeaderFilename(
      request.headers.get(PROFILE_PHOTO_FILENAME_HEADER),
    );
    const headerMime =
      request.headers.get(PROFILE_PHOTO_MIME_HEADER)?.trim() ||
      request.headers.get("content-type")?.split(";")[0]?.trim() ||
      "";

    const file = new File([buffer], filename, {
      type: headerMime || undefined,
      lastModified: Date.now(),
    });

    const validation = validateProfilePhotoFile({
      type: file.type,
      name: file.name,
      size: buffer.byteLength,
    });
    if (!validation.ok) {
      return jsonError(validation.message, 400);
    }

    const fileTyped = new File([buffer], filename, {
      type: validation.mimeType,
      lastModified: Date.now(),
    });

    const result = await updateUserProfilePhoto(session.user.id, fileTyped);

    if (!result.success) {
      return jsonError(result.message, 400);
    }

    try {
      await revalidateUserProfileViews(session.user.accountId ?? null);
    } catch (error) {
      console.error("[api/perfil/foto] revalidate falhou", error);
    }

    return NextResponse.json({
      message: result.message,
      fotoPerfil: result.fotoPerfil ?? null,
    } satisfies FotoResponseBody);
  } catch (error) {
    console.error("[api/perfil/foto] POST", error);
    return jsonError(PROFILE_PHOTO_GENERIC_ERROR, 500);
  }
}

/** Remove a foto de perfil do usuário autenticado. */
export async function DELETE() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return jsonError("Não autorizado.", 401);
    }

    const result = await removeUserProfilePhoto(session.user.id);

    if (!result.success) {
      return jsonError(result.message, 400);
    }

    try {
      await revalidateUserProfileViews(session.user.accountId ?? null);
    } catch (error) {
      console.error("[api/perfil/foto] revalidate falhou", error);
    }

    return NextResponse.json({
      message: result.message,
      fotoPerfil: null,
    } satisfies FotoResponseBody);
  } catch (error) {
    console.error("[api/perfil/foto] DELETE", error);
    return jsonError(PROFILE_PHOTO_GENERIC_ERROR, 500);
  }
}
