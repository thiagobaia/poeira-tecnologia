export const UNIDADE_COOKIE_NAME = "plataforma_unidade_id";
export const UNIDADE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export function getUnidadeCookieOptions() {
  return {
    maxAge: UNIDADE_COOKIE_MAX_AGE,
    path: "/",
    sameSite: "lax" as const,
    httpOnly: false,
  };
}

export function readUnidadeCookieClient(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${UNIDADE_COOKIE_NAME}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : null;
}
