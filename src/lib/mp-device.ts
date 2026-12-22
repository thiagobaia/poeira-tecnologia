/**
 * Device ID do MercadoPago.js V2 / security.js.
 * Variável global: window.MP_DEVICE_SESSION_ID
 * Enviar ao backend e repassar como header X-meli-session-id (meliSessionId no SDK).
 */

declare global {
  interface Window {
    MP_DEVICE_SESSION_ID?: string;
  }
}

/** Garante o script de security (além do SDK V2) para gerar MP_DEVICE_SESSION_ID cedo. */
export function ensureMpSecurityScript(): void {
  if (typeof document === "undefined") return;
  const src = "https://www.mercadopago.com/v2/security.js";
  if (document.querySelector(`script[src="${src}"]`)) return;
  const script = document.createElement("script");
  script.src = src;
  script.setAttribute("view", "checkout");
  document.head.appendChild(script);
}

export function getMpDeviceSessionId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const id = window.MP_DEVICE_SESSION_ID?.trim();
  return id || undefined;
}
