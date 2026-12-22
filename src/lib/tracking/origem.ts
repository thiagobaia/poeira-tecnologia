import { cookies } from "next/headers";

export const COOKIE_ORIGEM = "plataforma_origem";

export type OrigemConta = {
  origemUtmSource?: string | null;
  origemUtmMedium?: string | null;
  origemUtmCampaign?: string | null;
  origemReferrer?: string | null;
  gclid?: string | null;
  ttclid?: string | null;
};

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, 300) : null;
}

/** Campos de origem da conta a partir do cookie do 1º clique. Nunca lança. */
export async function lerOrigemDoCookie(): Promise<OrigemConta> {
  try {
    const bruto = (await cookies()).get(COOKIE_ORIGEM)?.value;
    if (!bruto) return {};
    const o = JSON.parse(decodeURIComponent(bruto)) as Record<string, unknown>;
    if (!o || typeof o !== "object") return {};
    return {
      origemUtmSource: texto(o.utm_source),
      origemUtmMedium: texto(o.utm_medium),
      origemUtmCampaign: texto(o.utm_campaign),
      origemReferrer: texto(o.referrer),
      gclid: texto(o.gclid),
      ttclid: texto(o.ttclid),
    };
  } catch {
    return {};
  }
}
