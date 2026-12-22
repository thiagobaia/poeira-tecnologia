import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { isConvertibleToWebp, optimizeImageToWebp } from "@/lib/image-processing";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export {
  UPLOAD_API_PREFIX,
  UPLOAD_LEGACY_PREFIX,
  buildUploadPublicUrl,
  normalizeUploadPublicUrl,
} from "@/lib/upload-public-url";
import {
  UPLOAD_API_PREFIX,
  buildUploadPublicUrl,
  normalizeUploadPublicUrl,
} from "@/lib/upload-public-url";

const UPLOADS_ROOT = path.join(process.cwd(), "public", "uploads");

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  pdf: "application/pdf",
};

export function isUploadPathForSubdir(
  imagePath: string | null | undefined,
  subdir: string,
): boolean {
  const normalized = normalizeUploadPublicUrl(imagePath);
  return normalized?.startsWith(`${UPLOAD_API_PREFIX}/${subdir}/`) ?? false;
}

export function resolveUploadDiskPath(publicUrl: string): string | null {
  const normalized = normalizeUploadPublicUrl(publicUrl);

  if (!normalized?.startsWith(`${UPLOAD_API_PREFIX}/`)) {
    return null;
  }

  const relativePath = normalized.slice(UPLOAD_API_PREFIX.length + 1);

  if (!relativePath || relativePath.includes("..")) {
    return null;
  }

  const diskPath = path.resolve(UPLOADS_ROOT, relativePath);
  const relativeToRoot = path.relative(UPLOADS_ROOT, diskPath);

  if (
    relativeToRoot.startsWith("..") ||
    path.isAbsolute(relativeToRoot)
  ) {
    return null;
  }

  return diskPath;
}

export function contentTypeFromUploadPath(filePath: string): string {
  const extension = path.extname(filePath).slice(1).toLowerCase();
  return MIME_BY_EXTENSION[extension] ?? "application/octet-stream";
}

const IMAGE_EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export function detectImageMimeFromMagicBytes(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  if (
    buffer.length >= 6 &&
    (buffer.toString("ascii", 0, 6) === "GIF87a" ||
      buffer.toString("ascii", 0, 6) === "GIF89a")
  ) {
    return "image/gif";
  }
  return null;
}

export async function saveUploadedImage(
  file: File,
  subdir: string,
  filenamePrefix: string,
  options: { maxWidth?: number } = {},
): Promise<string> {
  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Imagem muito grande. O limite é 5 MB.");
  }

  return saveImageBuffer(Buffer.from(await file.arrayBuffer()), subdir, filenamePrefix, options);
}

/** Limite da imagem que chega pela API dos agentes (o mesmo do Nginx). */
export const MAX_API_IMAGE_SIZE = 25 * 1024 * 1024;

/**
 * Mesma validação do upload (magic bytes + whitelist), a partir dos bytes:
 * para fotos que chegam pela API (multipart, base64 ou URL baixada).
 */
export async function saveImageBuffer(
  rawBuffer: Buffer,
  subdir: string,
  filenamePrefix: string,
  options: { maxWidth?: number } = {},
): Promise<string> {
  const detected = detectImageMimeFromMagicBytes(rawBuffer);
  if (!detected || !ALLOWED_IMAGE_TYPES.has(detected)) {
    throw new Error("Formato de imagem não suportado. Use JPG, PNG, WebP ou GIF.");
  }

  let buffer: Buffer<ArrayBufferLike> = rawBuffer;
  let extension = IMAGE_EXT_BY_MIME[detected] ?? "jpg";

  if (isConvertibleToWebp(detected)) {
    const optimized = await optimizeImageToWebp(rawBuffer, {
      maxWidth: options.maxWidth,
    });
    buffer = optimized.buffer;
    extension = optimized.extension;
  }

  const uploadDir = path.join(UPLOADS_ROOT, subdir);
  await mkdir(uploadDir, { recursive: true });

  const filename = `${filenamePrefix}-${randomUUID()}.${extension}`;

  await writeFile(path.join(uploadDir, filename), buffer);

  return buildUploadPublicUrl(`${subdir}/${filename}`);
}

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ALLOWED_FILE_EXTENSIONS = new Set([
  ".pdf",
  ".zip",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".mp4",
  ".csv",
  ".xlsx",
  ".docx",
]);

export async function saveUploadedFile(
  file: File,
  subdir: string,
  filenamePrefix: string,
): Promise<string> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Arquivo muito grande. O limite é 25 MB.");
  }

  const original = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
  const ext = path.extname(original).toLowerCase();
  if (!ext || !ALLOWED_FILE_EXTENSIONS.has(ext)) {
    throw new Error("Tipo de arquivo não permitido.");
  }

  const uploadDir = path.join(UPLOADS_ROOT, subdir);
  await mkdir(uploadDir, { recursive: true });

  const filename = `${filenamePrefix}-${randomUUID()}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadDir, filename), buffer);

  return buildUploadPublicUrl(`${subdir}/${filename}`);
}

export async function removeUploadedImage(
  imagePath: string | null | undefined,
  subdir: string,
) {
  if (!isUploadPathForSubdir(imagePath, subdir)) {
    return;
  }

  const diskPath = resolveUploadDiskPath(imagePath!);

  if (!diskPath) {
    return;
  }

  try {
    await unlink(diskPath);
  } catch {
    // Arquivo já removido ou inexistente.
  }
}
