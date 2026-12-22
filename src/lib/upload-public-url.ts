export const UPLOAD_API_PREFIX = "/api/uploads";
export const UPLOAD_LEGACY_PREFIX = "/uploads";

export function buildUploadPublicUrl(relativePath: string): string {
  const normalized = relativePath.replace(/^\/+/, "");
  return `${UPLOAD_API_PREFIX}/${normalized}`;
}

export function normalizeUploadPublicUrl(
  url: string | null | undefined,
): string | null {
  if (!url) {
    return null;
  }

  if (url.startsWith(`${UPLOAD_API_PREFIX}/`)) {
    return url;
  }

  if (url.startsWith(`${UPLOAD_LEGACY_PREFIX}/`)) {
    return `${UPLOAD_API_PREFIX}/${url.slice(UPLOAD_LEGACY_PREFIX.length + 1)}`;
  }

  return url;
}
